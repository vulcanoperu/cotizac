-- ════════════════════════════════════════════════════════════════════════
-- Cotización en blanco (D-35): cliente escrito a mano, sin registrarlo
--
-- · `quotations.client_id` puede quedar vacío; en ese caso los datos del cliente
--   van en `client_data` (siempre uno de los dos, nunca ambos).
-- · La base de datos valida y limpia esos datos, y los copia al emitir.
-- · Las cotizaciones con cliente registrado siguen funcionando exactamente igual.
--
-- No borra datos. Se puede volver a ejecutar sin errores.
-- ════════════════════════════════════════════════════════════════════════

alter table public.quotations alter column client_id drop not null;
alter table public.quotations add column if not exists client_data jsonb;
alter table public.quotations drop constraint if exists quotations_one_client;
alter table public.quotations add constraint quotations_one_client check ((client_id is null) = (client_data is not null));

/** Datos de un cliente escrito a mano: mismos límites que `clients`, con la forma de la copia histórica. */
create or replace function private.clean_client_data(c jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(c ->> 'name', ''));
  v_document text := btrim(coalesce(c ->> 'documentNumber', ''));
begin
  if char_length(v_name) not between 1 and 200 or v_document !~ '^(\d{8}|\d{11})?$' then
    raise exception 'invalid_client' using errcode = 'P0001';
  end if;
  return jsonb_build_object(
    'kind', case when char_length(v_document) = 11 then 'company' else 'person' end,
    'name', v_name,
    'documentNumber', v_document,
    'phone', left(btrim(coalesce(c ->> 'phone', '')), 30),
    'email', left(btrim(coalesce(c ->> 'email', '')), 160),
    'address', left(btrim(coalesce(c ->> 'address', '')), 200),
    'contactName', '');
end;
$$;

/** Copia histórica: datos actuales del negocio y del cliente (registrado o escrito a mano). */
create or replace function private.quotation_snapshot(cid uuid, p_client_id uuid, p_client_data jsonb)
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
    'client', coalesce(p_client_data, jsonb_build_object(
      'kind', cl.kind,
      'name', cl.name,
      'documentNumber', cl.document_number,
      'phone', cl.phone,
      'email', cl.email,
      'address', cl.address,
      'contactName', cl.contact_name)))
  from public.companies co
  left join public.clients cl on cl.company_id = co.id and cl.id = p_client_id
  where co.id = cid
$$;

/** Crea o reemplaza el contenido de una cotización. Igual que antes, y admite `manualClient`. */
create or replace function private.upsert_quotation(cid uuid, draft jsonb, allow_issued boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  qid uuid := nullif(draft ->> 'quotationId', '')::uuid;
  v_client public.clients;
  v_client_data jsonb;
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
  if jsonb_typeof(draft -> 'manualClient') = 'object' then
    -- Cotización en blanco: el cliente va escrito a mano y no se registra.
    v_client_data := private.clean_client_data(draft -> 'manualClient');
  else
    select * into v_client from public.clients c
    where c.id = nullif(draft ->> 'clientId', '')::uuid and c.company_id = cid;
    if v_client.id is null then
      raise exception 'invalid_client' using errcode = 'P0001';
    end if;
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
    insert into public.quotations (company_id, client_id, client_data, client_name, currency, tax_mode, tax_rate, global_discount_type, global_discount_value,
      items_total, global_discount, subtotal, tax, total, issue_date, valid_until, terms, payment_method, notes)
    values (cid, v_client.id, v_client_data, coalesce(v_client_data ->> 'name', v_client.name), v_currency, v_tax_mode, round(private.to_num(draft ->> 'taxRate'), 2), v_gd_type,
      round(private.to_num(draft ->> 'globalDiscountValue'), 4),
      (totals ->> 'itemsTotal')::numeric, (totals ->> 'globalDiscount')::numeric, (totals ->> 'subtotal')::numeric,
      (totals ->> 'tax')::numeric, (totals ->> 'total')::numeric, v_issue, v_valid,
      left(coalesce(draft ->> 'terms', ''), 2000), left(coalesce(draft ->> 'paymentMethod', ''), 600), left(coalesce(draft ->> 'notes', ''), 2000))
    returning id into qid;
    insert into public.quotation_status_history (quotation_id, company_id, status, changed_by) values (qid, cid, 'draft', (select auth.uid()));
  else
    update public.quotations set
      client_id = v_client.id,
      client_data = v_client_data,
      client_name = coalesce(v_client_data ->> 'name', v_client.name),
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
    snapshot = private.quotation_snapshot(cid, q.client_id, q.client_data)
  where id = qid;

  insert into public.quotation_status_history (quotation_id, company_id, status, changed_by) values (qid, cid, 'issued', (select auth.uid()));
  update public.usage_counters set quotes_issued = quotes_issued + 1 where company_id = cid and period = v_period;
  return qid;
end;
$$;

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
    snapshot = private.quotation_snapshot(cid, q.client_id, q.client_data)
  where id = p_id;
  insert into public.quotation_status_history (quotation_id, company_id, status, changed_by) values (p_id, cid, 'edited', (select auth.uid()));
  return p_id;
end;
$$;

/** Duplicar: también copia el cliente escrito a mano. */
create or replace function public.duplicate_quotation(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := private.current_company_id();
  src public.quotations;
  v_settings public.company_settings;
  v_client_name text;
  today date := private.lima_today();
  qid uuid;
begin
  perform private.assert_can_write(cid);
  select * into src from public.quotations where id = p_id and company_id = cid;
  if src.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  select * into v_settings from public.company_settings where company_id = cid;
  select name into v_client_name from public.clients where id = src.client_id;

  insert into public.quotations (company_id, client_id, client_data, client_name, currency, tax_mode, tax_rate, global_discount_type, global_discount_value,
    items_total, global_discount, subtotal, tax, total, issue_date, valid_until, terms, payment_method, notes, duplicated_from)
  values (cid, src.client_id, src.client_data, coalesce(v_client_name, src.client_name), src.currency, src.tax_mode, src.tax_rate, src.global_discount_type,
    src.global_discount_value, src.items_total, src.global_discount, src.subtotal, src.tax, src.total, today,
    today + v_settings.validity_days, src.terms, src.payment_method, src.notes, src.id)
  returning id into qid;

  insert into public.quotation_items (quotation_id, company_id, position, product_id, name, description, unit, quantity, unit_price,
    discount_type, discount_value, line_gross, line_discount, line_total)
  select qid, cid, position, product_id, name, description, unit, quantity, unit_price, discount_type, discount_value, line_gross, line_discount, line_total
  from public.quotation_items where quotation_id = src.id;

  insert into public.quotation_status_history (quotation_id, company_id, status, changed_by) values (qid, cid, 'draft', (select auth.uid()));
  return qid;
end;
$$;

-- La versión anterior (solo con cliente registrado) ya no la usa nadie.
drop function if exists private.quotation_snapshot(uuid, uuid);

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function private.clean_client_data(jsonb) from public, anon, authenticated;
revoke all on function private.quotation_snapshot(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function private.upsert_quotation(uuid, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.issue_quotation(jsonb) from public, anon, authenticated;
revoke all on function public.update_issued_quotation(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.duplicate_quotation(uuid) from public, anon, authenticated;
grant execute on function public.issue_quotation(jsonb) to authenticated;
grant execute on function public.update_issued_quotation(uuid, jsonb) to authenticated;
grant execute on function public.duplicate_quotation(uuid) to authenticated;
