-- ════════════════════════════════════════════════════════════════════════
-- Cotiza — Archivar cotizaciones (pedido del dueño, 2026-12-06)
--
-- · Eliminar: solo borradores y emitidas que nunca se enviaron (el cliente no
--   las vio). La numeración se ajusta igual que antes (roadmap D-21).
-- · Archivar: las que el cliente ya recibió (Enviada, Aceptada, Rechazada,
--   Vencida, o una emitida que se envió antes y luego se editó). Se ocultan de
--   la lista, conservan su número y su historial, y se pueden restaurar.
-- · Una cotización archivada no se modifica (estado ni contenido): primero se
--   restaura. Archivar y restaurar siempre están permitidos (como clientes y
--   productos) y no consumen ni devuelven cupo.
-- No borra datos. Se puede volver a ejecutar sin errores (si quedó a medias).
-- ════════════════════════════════════════════════════════════════════════

alter table public.quotations add column if not exists archived_at timestamptz;
alter table public.quotations drop constraint if exists quotations_archived_not_draft;
alter table public.quotations add constraint quotations_archived_not_draft check (archived_at is null or status <> 'draft');

create index if not exists quotations_company_active_idx on public.quotations (company_id, issue_date desc) where archived_at is null;

-- ───────────────────────── Reglas ─────────────────────────

/** ¿El cliente ya la recibió? (alguna vez pasó por Enviada, Aceptada, Rechazada o Vencida) */
create or replace function private.quotation_was_shared(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.quotation_status_history h
    where h.quotation_id = p_id and h.status in ('sent', 'accepted', 'rejected', 'expired'))
$$;

/** Se elimina un borrador o una emitida que nunca se envió; las demás se archivan. */
create or replace function private.quotation_is_deletable(q public.quotations)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select q.status = 'draft' or (q.status = 'issued' and not private.quotation_was_shared(q.id))
$$;

/**
 * Una cotización archivada no cambia: solo se puede restaurar.
 * Excepción: `duplicated_from` pasa a null si se elimina la cotización de la que
 * se copió (lo hace la clave foránea, no el usuario).
 */
create or replace function private.enforce_quotation_archive()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.archived_at is not null and new.archived_at is not null
    and (to_jsonb(new) - 'duplicated_from' - 'updated_at' - 'search_text') is distinct from (to_jsonb(old) - 'duplicated_from' - 'updated_at' - 'search_text') then
    raise exception 'archived' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists quotations_archive_rules on public.quotations;
create trigger quotations_archive_rules before update on public.quotations
  for each row execute function private.enforce_quotation_archive();

-- ───────────────────────── Eliminar (ahora con restricción) ─────────────────────────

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
  if not private.quotation_is_deletable(q) then
    raise exception 'not_deletable' using errcode = 'P0001';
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

-- ───────────────────────── Archivar / restaurar ─────────────────────────

create or replace function public.set_quotation_archived(p_id uuid, p_archived boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := private.current_company_id();
  q public.quotations;
begin
  select * into q from public.quotations where id = p_id and company_id = cid for update;
  if q.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if p_archived then
    if q.archived_at is not null then
      return;
    end if;
    if q.status = 'draft' or private.quotation_is_deletable(q) then
      raise exception 'not_archivable' using errcode = 'P0001';
    end if;
    update public.quotations set archived_at = now() where id = p_id;
  elsif q.archived_at is not null then
    update public.quotations set archived_at = null where id = p_id;
  end if;
end;
$$;

-- ───────────────────────── Contadores del inicio (sin archivadas) ─────────────────────────

create or replace function public.get_home_counts()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'clients', (select count(*) from public.clients where company_id = c.cid and archived_at is null),
    'products', (select count(*) from public.products where company_id = c.cid and archived_at is null),
    'quotations', (select count(*) from public.quotations where company_id = c.cid and archived_at is null))
  from (select private.current_company_id() as cid) c
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function private.quotation_was_shared(uuid) from public, anon, authenticated;
revoke all on function private.quotation_is_deletable(public.quotations) from public, anon, authenticated;
revoke all on function private.enforce_quotation_archive() from public, anon, authenticated;
revoke all on function public.set_quotation_archived(uuid, boolean) from public, anon, authenticated;
revoke all on function public.get_home_counts() from public, anon, authenticated;
grant execute on function public.set_quotation_archived(uuid, boolean) to authenticated;
grant execute on function public.get_home_counts() to authenticated;
