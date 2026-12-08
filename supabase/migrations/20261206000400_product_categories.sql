-- ════════════════════════════════════════════════════════════════════════
-- Cotiza — Categorías y subcategorías de productos (pedido del dueño, 2026-12-06)
--
-- · Dos niveles: categoría (parent_id null) → subcategoría (parent_id = categoría).
-- · Un producto apunta a una categoría o a una subcategoría (`products.category_id`).
-- · `products.category` (texto) pasa a ser la ruta legible ("Impresos › Tarjetas"),
--   calculada por la base de datos: la usan la búsqueda y la lista sin consultas extra.
--   El cliente ya no puede escribirla.
-- · Eliminar una categoría elimina sus subcategorías; los productos quedan sin
--   categoría (no se borran).
-- · Convierte las categorías escritas a mano (texto libre) en categorías reales.
-- No borra datos.
-- ════════════════════════════════════════════════════════════════════════

create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  parent_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, company_id),
  -- La subcategoría pertenece al mismo negocio que su categoría.
  foreign key (parent_id, company_id) references public.product_categories (id, company_id) on delete cascade
);

-- Nombres únicos entre hermanas (sin distinguir mayúsculas ni tildes).
create unique index product_categories_unique_name
  on public.product_categories (company_id, coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), private.normalize_search(btrim(name)));
create index product_categories_parent_idx on public.product_categories (parent_id);

alter table public.products add column category_id uuid;
alter table public.products
  add constraint products_category_fk foreign key (category_id, company_id)
  references public.product_categories (id, company_id) on delete set null (category_id);
create index products_category_idx on public.products (company_id, category_id);

-- ───────────────────────── Reglas ─────────────────────────

/** Ruta legible de una categoría: "Impresos" o "Impresos › Tarjetas". */
create or replace function private.category_path(cat_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when p.id is null then c.name else p.name || ' › ' || c.name end
  from public.product_categories c
  left join public.product_categories p on p.id = c.parent_id
  where c.id = cat_id
$$;

/** Categorías: suscripción vigente, solo dos niveles y nombre sin espacios sobrantes. */
create or replace function private.enforce_category_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform private.assert_can_write(old.company_id);
    return old;
  end if;
  perform private.assert_can_write(new.company_id);
  new.name := btrim(regexp_replace(new.name, '\s+', ' ', 'g'));
  if new.parent_id is not null then
    if new.parent_id = new.id
       or exists (select 1 from public.product_categories p where p.id = new.parent_id and p.parent_id is not null)
       or (tg_op = 'UPDATE' and exists (select 1 from public.product_categories ch where ch.parent_id = new.id)) then
      raise exception 'category_depth' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger product_categories_rules before insert or update or delete on public.product_categories
  for each row execute function private.enforce_category_rules();
create trigger product_categories_updated_at before update on public.product_categories
  for each row execute function private.set_updated_at();

/** Al renombrar o mover una categoría, actualiza la ruta de sus productos (y los de sus subcategorías). */
create or replace function private.refresh_category_paths()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.products pr
  set category = coalesce(private.category_path(pr.category_id), '')
  where pr.company_id = new.company_id
    and pr.category_id in (select c.id from public.product_categories c where c.id = new.id or c.parent_id = new.id);
  return null;
end;
$$;

create trigger product_categories_paths after update of name, parent_id on public.product_categories
  for each row execute function private.refresh_category_paths();

/** Producto: la ruta de texto siempre se calcula desde `category_id`. */
create or replace function private.set_product_category_path()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.category := coalesce(private.category_path(new.category_id), '');
  return new;
end;
$$;

-- El nombre hace que se ejecute antes que `products_rules` (orden alfabético).
create trigger products_category_path before insert or update on public.products
  for each row execute function private.set_product_category_path();

-- ───────────────────────── Datos existentes ─────────────────────────
-- Las categorías escritas a mano se convierten en categorías de primer nivel.
-- `products_rules` se pausa solo durante esta conversión: no es un cambio del usuario
-- y no debe fallar por una suscripción vencida.

alter table public.products disable trigger products_rules;
alter table public.product_categories disable trigger product_categories_rules;

insert into public.product_categories (company_id, name)
select distinct on (company_id, private.normalize_search(btrim(category))) company_id, left(btrim(category), 60)
from public.products
where btrim(category) <> ''
order by company_id, private.normalize_search(btrim(category)), btrim(category);

update public.products pr
set category_id = c.id
from public.product_categories c
where c.company_id = pr.company_id
  and c.parent_id is null
  and private.normalize_search(c.name) = private.normalize_search(left(btrim(pr.category), 60))
  and btrim(pr.category) <> '';

alter table public.product_categories enable trigger product_categories_rules;
alter table public.products enable trigger products_rules;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on public.product_categories from public, anon, authenticated;
revoke all on function private.category_path(uuid) from public, anon, authenticated;
revoke all on function private.enforce_category_rules() from public, anon, authenticated;
revoke all on function private.refresh_category_paths() from public, anon, authenticated;
revoke all on function private.set_product_category_path() from public, anon, authenticated;

alter table public.product_categories enable row level security;
grant select, delete on public.product_categories to authenticated;
grant insert (company_id, parent_id, name) on public.product_categories to authenticated;
grant update (name, parent_id) on public.product_categories to authenticated;
create policy product_categories_read on public.product_categories for select to authenticated using ((select private.is_member(company_id)));
create policy product_categories_insert on public.product_categories for insert to authenticated with check ((select private.is_member(company_id)));
create policy product_categories_update on public.product_categories for update to authenticated
  using ((select private.is_member(company_id))) with check ((select private.is_member(company_id)));
create policy product_categories_delete on public.product_categories for delete to authenticated using ((select private.is_member(company_id)));

-- Productos: se elige `category_id`; la ruta de texto la escribe solo la base de datos.
revoke insert (category), update (category) on public.products from authenticated;
grant insert (category_id), update (category_id) on public.products to authenticated;
