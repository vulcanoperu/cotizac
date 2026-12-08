-- ════════════════════════════════════════════════════════════════════════
-- Cotiza — Editar y eliminar cotizaciones emitidas (pedido del dueño, 2026-12-06)
--
-- · Editar: la cotización CONSERVA su número. La base de datos recalcula los
--   importes, actualiza la copia histórica (datos actuales del negocio y del
--   cliente) y la deja en "Emitida" (la versión nueva aún no se envió).
--   El historial registra "Editada". No consume cupo del mes.
-- · Eliminar: cualquier cotización. Numeración: la próxima cotización usa el
--   número siguiente al más alto que exista. Si eliminas la última, su número
--   se vuelve a usar; si eliminas una anterior, ese número queda libre (las
--   demás no se renumeran: quizá ya se enviaron a los clientes).
--   Eliminar no devuelve el cupo del mes (evita emitir sin límite).
-- · Corrige el formato del número a partir de 10 000 (lpad recortaba dígitos).
-- No borra datos.
-- ════════════════════════════════════════════════════════════════════════

-- Correlativo numérico de cada cotización emitida (el texto lleva el prefijo).
alter table public.quotations add column number_seq integer check (number_seq > 0);

-- Hasta hoy el número era prefijo + 4 dígitos: los 4 últimos son el correlativo.
update public.quotations set number_seq = right(number, 4)::integer where number is not null;

alter table public.quotations add constraint quotations_number_seq_issued check ((status = 'draft') = (number_seq is null));
create unique index quotations_number_seq_unique on public.quotations (company_id, number_seq) where number_seq is not null;

-- El historial también registra las ediciones.
alter table public.quotation_status_history drop constraint quotation_status_history_status_check;
alter table public.quotation_status_history add constraint quotation_status_history_status_check
  check (status in ('draft', 'issued', 'sent', 'accepted', 'rejected', 'expired', 'edited'));

-- ───────────────────────── Funciones internas ─────────────────────────

/** Número visible: prefijo + correlativo con al menos 4 dígitos. */
create or replace function private.format_quotation_number(prefix text, seq integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(prefix, '') || lpad(seq::text, greatest(4, length(seq::text)), '0')
$$;

/** Copia histórica: datos actuales del negocio y del cliente. */
create or replace function private.quotation_snapshot(cid uuid, p_client_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'templateVersion', 1,
    'issuer', jsonb_build_object(
      'tradeName', co.trade_name,
      'legalName', co.legal_name,
      'ruc', co.ruc,
      'address', co.address,
      'phone', co.phone,
      'email', co.email,
      'logoPath', co.logo_path,
      'bankInfo', co.bank_info,
      'brandColor', co.brand_color),
    'client', jsonb_build_object(
      'kind', cl.kind,
      'name', cl.name,
      'documentNumber', cl.document_number,
      'phone', cl.phone,
      'email', cl.email,
      'address', cl.address,
      'contactName', cl.contact_name))
  from public.companies co
  join public.clients cl on cl.company_id = co.id and cl.id = p_client_id
  where co.id = cid
$$;

/**
 * Crea o reemplaza el contenido de una cotización a partir del borrador del frontend.
 * Recalcula SIEMPRE los importes. Con `allow_issued` puede reescribir una emitida
 * (sin tocar su número ni su estado): solo lo usa `update_issued_quotation`.
 */
create or replace function private.upsert_quotation(cid uuid, draft jsonb, allow_issued boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  qid uuid := nullif(draft ->> 'quotationId', '')::uuid;
  v_client public.clients;
  existing public.quotations;
  valid_lines jsonb;
  totals jsonb;
  v_currency text := draft ->> 'currency';
  v_tax_mode text := draft ->> 'taxMode';
  v_gd_type text := coalesce(draft ->> 'globalDiscountType', 'percent');
  v_issue date;
  v_valid date;
  i integer;
  line jsonb;
  line_result jsonb;
begin
  select * into v_client from public.clients c
  where c.id = nullif(draft ->> 'clientId', '')::uuid and c.company_id = cid;
  if v_client.id is null then
    raise exception 'invalid_client' using errcode = 'P0001';
  end if;

  if v_currency not in ('PEN', 'USD') or v_tax_mode not in ('excluded', 'included', 'none') or v_gd_type not in ('percent', 'amount') then
    raise exception 'invalid_quotation' using errcode = 'P0001';
  end if;

  v_issue := coalesce(nullif(draft ->> 'issueDate', '')::date, private.lima_today());
  v_valid := coalesce(nullif(draft ->> 'validUntil', '')::date, v_issue);
  if v_valid < v_issue then
    raise exception 'invalid_dates' using errcode = 'P0001';
  end if;

  -- Solo líneas con nombre (igual que el frontend).
  select coalesce(jsonb_agg(l order by ord), '[]'::jsonb) into valid_lines
  from jsonb_array_elements(coalesce(draft -> 'lines', '[]'::jsonb)) with ordinality as t(l, ord)
  where btrim(coalesce(l ->> 'name', '')) <> '';

  if jsonb_array_length(valid_lines) > 200 then
    raise exception 'invalid_quotation' using errcode = 'P0001';
  end if;

  totals := private.calculate_totals(valid_lines, v_gd_type, draft ->> 'globalDiscountValue', v_tax_mode, draft ->> 'taxRate');

  if qid is not null then
    select * into existing from public.quotations q where q.id = qid and q.company_id = cid for update;
    if existing.id is null then
      raise exception 'not_found' using errcode = 'P0001';
    end if;
    if existing.status <> 'draft' and not allow_issued then
      raise exception 'already_issued' using errcode = 'P0001';
    end if;
  end if;

  if existing.id is null then
    insert into public.quotations (company_id, client_id, client_name, currency, tax_mode, tax_rate, global_discount_type, global_discount_value,
      items_total, global_discount, subtotal, tax, total, issue_date, valid_until, terms, payment_method, notes)
    values (cid, v_client.id, v_client.name, v_currency, v_tax_mode, round(private.to_num(draft ->> 'taxRate'), 2), v_gd_type,
      round(private.to_num(draft ->> 'globalDiscountValue'), 4),
      (totals ->> 'itemsTotal')::numeric, (totals ->> 'globalDiscount')::numeric, (totals ->> 'subtotal')::numeric,
      (totals ->> 'tax')::numeric, (totals ->> 'total')::numeric, v_issue, v_valid,
      left(coalesce(draft ->> 'terms', ''), 2000), left(coalesce(draft ->> 'paymentMethod', ''), 600), left(coalesce(draft ->> 'notes', ''), 2000))
    returning id into qid;
    insert into public.quotation_status_history (quotation_id, company_id, status, changed_by) values (qid, cid, 'draft', (select auth.uid()));
  else
    update public.quotations set
      client_id = v_client.id,
      client_name = v_client.name,
      currency = v_currency,
      tax_mode = v_tax_mode,
      tax_rate = round(private.to_num(draft ->> 'taxRate'), 2),
      global_discount_type = v_gd_type,
      global_discount_value = round(private.to_num(draft ->> 'globalDiscountValue'), 4),
      items_total = (totals ->> 'itemsTotal')::numeric,
      global_discount = (totals ->> 'globalDiscount')::numeric,
      subtotal = (totals ->> 'subtotal')::numeric,
      tax = (totals ->> 'tax')::numeric,
      total = (totals ->> 'total')::numeric,
      issue_date = v_issue,
      valid_until = v_valid,
      terms = left(coalesce(draft ->> 'terms', ''), 2000),
      payment_method = left(coalesce(draft ->> 'paymentMethod', ''), 600),
      notes = left(coalesce(draft ->> 'notes', ''), 2000)
    where id = qid;
    delete from public.quotation_items where quotation_id = qid;
  end if;

  for i in 0 .. jsonb_array_length(valid_lines) - 1 loop
    line := valid_lines -> i;
    line_result := totals -> 'lines' -> i;
    insert into public.quotation_items (quotation_id, company_id, position, product_id, name, description, unit, quantity, unit_price,
      discount_type, discount_value, line_gross, line_discount, line_total)
    values (qid, cid, i + 1,
      case when exists (select 1 from public.products p where p.id = nullif(line ->> 'productId', '')::uuid and p.company_id = cid)
        then nullif(line ->> 'productId', '')::uuid end,
      left(btrim(line ->> 'name'), 200),
      left(btrim(coalesce(line ->> 'description', '')), 1000),
      left(coalesce(line ->> 'unit', ''), 30),
      round(private.to_num(line ->> 'quantity'), 3),
      round(private.to_num(line ->> 'unitPrice'), 4),
      case when line ->> 'discountType' = 'amount' then 'amount' else 'percent' end,
      round(private.to_num(line ->> 'discountValue'), 4),
      (line_result ->> 'gross')::numeric, (line_result ->> 'discount')::numeric, (line_result ->> 'total')::numeric);
  end loop;

  return qid;
end;
$$;

/** Borradores: misma lógica, nunca sobre una emitida. */
create or replace function private.upsert_draft(cid uuid, draft jsonb)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.upsert_quotation(cid, draft, false)
$$;

-- ───────────────────────── Emitir (ahora guarda el correlativo) ─────────────────────────

create or replace function public.issue_quotation(p_draft jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := private.current_company_id();
  plan public.plans;
  qid uuid;
  q public.quotations;
  v_settings public.company_settings;
  v_period date := private.lima_month(now());
  used integer;
  n integer;
begin
  perform private.assert_can_write(cid);
  plan := private.company_plan(cid);

  insert into public.usage_counters (company_id, period) values (cid, v_period) on conflict do nothing;
  select quotes_issued into used from public.usage_counters where company_id = cid and period = v_period for update;
  if used >= plan.max_quotes_per_month then
    raise exception 'limit_quotes' using errcode = 'P0001', detail = plan.name || '|' || plan.max_quotes_per_month;
  end if;

  qid := private.upsert_draft(cid, p_draft);
  select * into q from public.quotations where id = qid;
  if not exists (select 1 from public.quotation_items where quotation_id = qid) then
    raise exception 'empty_quotation' using errcode = 'P0001';
  end if;

  select * into v_settings from public.company_settings where company_id = cid;

  update public.quotation_counters set next_number = next_number + 1 where company_id = cid returning next_number - 1 into n;
  if n is null then
    insert into public.quotation_counters (company_id, next_number) values (cid, 2);
    n := 1;
  end if;

  update public.quotations set
    number = private.format_quotation_number(v_settings.number_prefix, n),
    number_seq = n,
    status = 'issued',
    issued_at = now(),
    template_version = 1,
    snapshot = private.quotation_snapshot(cid, q.client_id)
  where id = qid;

  insert into public.quotation_status_history (quotation_id, company_id, status, changed_by) values (qid, cid, 'issued', (select auth.uid()));
  update public.usage_counters set quotes_issued = quotes_issued + 1 where company_id = cid and period = v_period;
  return qid;
end;
$$;

-- ───────────────────────── Editar una emitida ─────────────────────────

/**
 * Reescribe una cotización emitida conservando su número. Recalcula, actualiza
 * la copia histórica, la deja en "Emitida" y registra "Editada" en el historial.
 * No consume cupo del mes.
 */
create or replace function public.update_issued_quotation(p_id uuid, p_draft jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := private.current_company_id();
  q public.quotations;
begin
  perform private.assert_can_write(cid);
  select * into q from public.quotations where id = p_id and company_id = cid for update;
  if q.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if q.status = 'draft' then
    raise exception 'not_issued' using errcode = 'P0001';
  end if;

  perform private.upsert_quotation(cid, jsonb_set(coalesce(p_draft, '{}'::jsonb), '{quotationId}', to_jsonb(p_id::text)), true);
  if not exists (select 1 from public.quotation_items where quotation_id = p_id) then
    raise exception 'empty_quotation' using errcode = 'P0001';
  end if;

  select * into q from public.quotations where id = p_id;
  update public.quotations set
    status = 'issued',
    snapshot = private.quotation_snapshot(cid, q.client_id)
  where id = p_id;
  insert into public.quotation_status_history (quotation_id, company_id, status, changed_by) values (p_id, cid, 'edited', (select auth.uid()));
  return p_id;
end;
$$;

-- ───────────────────────── Eliminar (borrador o emitida) ─────────────────────────

/**
 * Elimina una cotización y ajusta la numeración: la próxima usará el número
 * siguiente al más alto que quede. Devuelve {deletedNumber, nextNumber}.
 * No devuelve el cupo del mes.
 */
create or replace function public.delete_quotation(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := private.current_company_id();
  q public.quotations;
  v_next integer;
  v_prefix text;
begin
  select * into q from public.quotations where id = p_id and company_id = cid for update;
  if q.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  -- Bloquea el correlativo (igual que al emitir) para que nadie emita mientras tanto.
  perform 1 from public.quotation_counters where company_id = cid for update;

  delete from public.quotations where id = p_id;

  select coalesce(max(number_seq), 0) + 1 into v_next from public.quotations where company_id = cid and number_seq is not null;
  if q.number_seq is not null then
    update public.quotation_counters set next_number = v_next where company_id = cid;
  else
    select next_number into v_next from public.quotation_counters where company_id = cid;
  end if;
  select number_prefix into v_prefix from public.company_settings where company_id = cid;

  return jsonb_build_object('deletedNumber', q.number, 'nextNumber', private.format_quotation_number(v_prefix, coalesce(v_next, 1)));
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function private.format_quotation_number(text, integer) from public, anon, authenticated;
revoke all on function private.quotation_snapshot(uuid, uuid) from public, anon, authenticated;
revoke all on function private.upsert_quotation(uuid, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.update_issued_quotation(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.delete_quotation(uuid) from public, anon, authenticated;
grant execute on function public.update_issued_quotation(uuid, jsonb) to authenticated;
grant execute on function public.delete_quotation(uuid) to authenticated;
