-- ════════════════════════════════════════════════════════════════════════
-- Cotiza — Número inicial de la numeración (pedido del dueño, 2026-12-06)
--
-- · El usuario elige en Configuración con qué número empieza (o sigue) su
--   numeración. Útil si viene de otro sistema o de cotizaciones en papel.
-- · Nunca puede ser menor o igual que una cotización ya emitida (evita números
--   repetidos): el mínimo es el correlativo más alto + 1.
-- · El número inicial es un piso: al eliminar cotizaciones la numeración vuelve
--   al siguiente libre, pero nunca por debajo del número inicial.
-- No borra datos. Se puede volver a ejecutar sin errores.
-- ════════════════════════════════════════════════════════════════════════

alter table public.quotation_counters
  add column if not exists start_number integer not null default 1 check (start_number between 1 and 999999);

-- ───────────────────────── Lectura ─────────────────────────

/** Próximo número, número inicial y mínimo permitido (correlativo más alto + 1). */
create or replace function public.get_quotation_numbering()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'nextNumber', coalesce(qc.next_number, 1),
    'startNumber', coalesce(qc.start_number, 1),
    'minNumber', coalesce((select max(q.number_seq) from public.quotations q where q.company_id = c.cid), 0) + 1)
  from (select private.current_company_id() as cid) c
  left join public.quotation_counters qc on qc.company_id = c.cid
  where c.cid is not null
$$;

-- ───────────────────────── Cambiar el número inicial ─────────────────────────

create or replace function public.set_quotation_start_number(p_number integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := private.current_company_id();
  v_min integer;
begin
  if cid is null then
    raise exception 'not_member' using errcode = 'P0001';
  end if;
  if p_number is null or p_number < 1 or p_number > 999999 then
    raise exception 'invalid_start_number' using errcode = 'P0001';
  end if;

  -- Bloquea el correlativo (igual que al emitir o eliminar).
  insert into public.quotation_counters (company_id) values (cid) on conflict do nothing;
  perform 1 from public.quotation_counters where company_id = cid for update;

  select coalesce(max(number_seq), 0) + 1 into v_min from public.quotations where company_id = cid;
  if p_number < v_min then
    raise exception 'start_number_too_low' using errcode = 'P0001', detail = v_min::text;
  end if;

  update public.quotation_counters set next_number = p_number, start_number = p_number where company_id = cid;
  return public.get_quotation_numbering();
end;
$$;

-- ───────────────────────── Eliminar: respeta el número inicial ─────────────────────────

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
  v_start integer;
  v_prefix text;
begin
  select * into q from public.quotations where id = p_id and company_id = cid for update;
  if q.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if not private.quotation_is_deletable(q) then
    raise exception 'not_deletable' using errcode = 'P0001';
  end if;
  -- Bloquea el correlativo (igual que al emitir) para que nadie emita mientras tanto.
  select start_number into v_start from public.quotation_counters where company_id = cid for update;

  delete from public.quotations where id = p_id;

  if q.number_seq is not null then
    -- El siguiente libre, pero nunca por debajo del número inicial elegido.
    select greatest(coalesce(max(number_seq), 0) + 1, coalesce(v_start, 1)) into v_next from public.quotations where company_id = cid;
    update public.quotation_counters set next_number = v_next where company_id = cid;
  else
    select next_number into v_next from public.quotation_counters where company_id = cid;
  end if;
  select number_prefix into v_prefix from public.company_settings where company_id = cid;

  return jsonb_build_object('deletedNumber', q.number, 'nextNumber', private.format_quotation_number(v_prefix, coalesce(v_next, 1)));
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function public.get_quotation_numbering() from public, anon, authenticated;
revoke all on function public.set_quotation_start_number(integer) from public, anon, authenticated;
revoke all on function public.delete_quotation(uuid) from public, anon, authenticated;
grant execute on function public.get_quotation_numbering() to authenticated;
grant execute on function public.set_quotation_start_number(integer) to authenticated;
grant execute on function public.delete_quotation(uuid) to authenticated;
