-- ════════════════════════════════════════════════════════════════════════
-- Cotiza — Eliminar clientes y productos (pedido del dueño, 2026-12-07)
--
-- · Un cliente o producto que NUNCA se usó en una cotización (ni siquiera en un
--   borrador) se puede eliminar. Así se corrigen los creados por error o de prueba.
-- · Si ya se usó, no se elimina (las cotizaciones lo referencian): se archiva,
--   como hasta ahora. La base de datos lo comprueba; la pantalla solo lo refleja.
-- · Eliminar libera su lugar en el límite del plan.
-- No borra datos por sí misma. Se puede volver a ejecutar sin errores.
-- ════════════════════════════════════════════════════════════════════════

/** Elimina un cliente de tu negocio que nunca se usó en una cotización. */
create or replace function public.delete_client(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := private.current_company_id();
begin
  if cid is null then
    raise exception 'not_member' using errcode = 'P0001';
  end if;
  perform 1 from public.clients where id = p_id and company_id = cid for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.quotations where company_id = cid and client_id = p_id) then
    raise exception 'in_use' using errcode = 'P0001';
  end if;
  delete from public.clients where id = p_id and company_id = cid;
exception
  -- Una cotización creada al mismo tiempo: la clave foránea lo impide igual.
  when foreign_key_violation then
    raise exception 'in_use' using errcode = 'P0001';
end;
$$;

/** Elimina un producto de tu catálogo que nunca se usó en una cotización. */
create or replace function public.delete_product(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := private.current_company_id();
begin
  if cid is null then
    raise exception 'not_member' using errcode = 'P0001';
  end if;
  perform 1 from public.products where id = p_id and company_id = cid for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.quotation_items where company_id = cid and product_id = p_id) then
    raise exception 'in_use' using errcode = 'P0001';
  end if;
  delete from public.products where id = p_id and company_id = cid;
exception
  when foreign_key_violation then
    raise exception 'in_use' using errcode = 'P0001';
end;
$$;

-- Busca rápido si un producto aparece en alguna cotización.
create index if not exists quotation_items_product_idx on public.quotation_items (company_id, product_id) where product_id is not null;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function public.delete_client(uuid) from public, anon, authenticated;
revoke all on function public.delete_product(uuid) from public, anon, authenticated;
grant execute on function public.delete_client(uuid) to authenticated;
grant execute on function public.delete_product(uuid) to authenticated;
