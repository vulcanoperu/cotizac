-- ════════════════════════════════════════════════════════════════════════
-- Cotiza — esquema inicial (Fase 3)
--
-- Multiempresa en una sola base de datos. Reglas:
--  · RLS activado en TODAS las tablas de `public`. Nunca desactivarlo.
--  · Las cotizaciones, ítems e historial solo se escriben mediante funciones
--    RPC (SECURITY DEFINER) que validan membresía, plan y recalculan importes.
--  · Los importes se recalculan aquí con las MISMAS reglas que
--    src/lib/currency/money.ts (HALF_UP a 2 decimales por línea y por total).
--  · Registro solo con invitación durante la beta (tabla `invitations`).
--
-- Archivo idempotente solo en parte: está pensado para aplicarse UNA vez sobre
-- un proyecto nuevo (supabase db push o el editor SQL de Supabase).
-- ════════════════════════════════════════════════════════════════════════

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ───────────────────────── Utilidades ─────────────────────────

/** Texto de búsqueda: minúsculas y sin tildes (igual que `normalize` del frontend). */
create or replace function private.normalize_search(value text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(translate(coalesce(value, ''),
    'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç',
    'AAAAAEEEEIIIIOOOOOUUUUNCaaaaaeeeeiiiiooooouuuunc'))
$$;

/** Fecha comercial de hoy en Lima. */
create or replace function private.lima_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Lima')::date
$$;

/** Primer día del mes comercial (Lima) de un instante dado. */
create or replace function private.lima_month(at_time timestamptz)
returns date
language sql
stable
set search_path = ''
as $$
  select date_trunc('month', (at_time at time zone 'America/Lima'))::date
$$;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ───────────────────────── Planes ─────────────────────────

create table public.plans (
  code text primary key check (code in ('basic', 'pro', 'business')),
  name text not null,
  monthly_price numeric(10, 2) not null check (monthly_price >= 0),
  yearly_price numeric(10, 2) not null check (yearly_price >= 0),
  max_users integer not null check (max_users > 0),
  max_clients integer not null check (max_clients > 0),
  max_products integer not null check (max_products > 0),
  max_quotes_per_month integer not null check (max_quotes_per_month > 0),
  features jsonb not null default '{}'::jsonb,
  is_available boolean not null default false,
  sort_order integer not null default 0
);

insert into public.plans (code, name, monthly_price, yearly_price, max_users, max_clients, max_products, max_quotes_per_month, features, is_available, sort_order) values
  ('basic', 'Básico', 10.00, 100.00, 1, 100, 100, 50, '{"pdfBranding": true, "whatsapp": true, "bulkExport": false, "permissions": false}', true, 1),
  ('pro', 'Profesional', 20.00, 200.00, 2, 1000, 1000, 300, '{"pdfBranding": true, "whatsapp": true, "bulkExport": true, "permissions": false}', false, 2),
  ('business', 'Empresarial', 30.00, 300.00, 5, 5000, 5000, 1000, '{"pdfBranding": true, "whatsapp": true, "bulkExport": true, "permissions": true}', false, 3);

-- ───────────────────────── Perfiles, empresas y membresías ─────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  onboarded_at timestamptz,
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  trade_name text not null default '' check (char_length(trade_name) <= 120),
  legal_name text not null default '' check (char_length(legal_name) <= 160),
  ruc text not null default '' check (ruc = '' or ruc ~ '^\d{11}$'),
  address text not null default '' check (char_length(address) <= 200),
  phone text not null default '' check (char_length(phone) <= 30),
  email text not null default '' check (char_length(email) <= 160),
  bank_info text not null default '' check (char_length(bank_info) <= 600),
  -- Ruta en el bucket privado `logos`; siempre dentro de la carpeta de la empresa.
  logo_path text check (logo_path is null or (starts_with(logo_path, id::text || '/') and char_length(logo_path) <= 200)),
  brand_color text not null default 'violet' check (brand_color in ('violet', 'blue', 'green', 'amber', 'red', 'slate')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.company_members (
  company_id uuid not null references public.companies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);
create index company_members_user_idx on public.company_members (user_id);

create table public.company_settings (
  company_id uuid primary key references public.companies (id) on delete cascade,
  default_currency text not null default 'PEN' check (default_currency in ('PEN', 'USD')),
  tax_rate numeric(5, 2) not null default 18 check (tax_rate >= 0 and tax_rate <= 100),
  tax_mode text not null default 'excluded' check (tax_mode in ('excluded', 'included', 'none')),
  number_prefix text not null default 'COT-' check (char_length(number_prefix) <= 12),
  validity_days integer not null default 15 check (validity_days between 1 and 365),
  default_terms text not null default 'Precios válidos durante la vigencia indicada.' check (char_length(default_terms) <= 2000),
  payment_method text not null default '' check (char_length(payment_method) <= 600),
  default_notes text not null default '' check (char_length(default_notes) <= 2000),
  updated_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null unique references public.companies (id) on delete cascade,
  plan_code text not null references public.plans (code),
  status text not null check (status in ('trial', 'active', 'expired', 'suspended', 'cancelled')),
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

/** Invitaciones de la beta. Solo las crea el administrador (editor SQL / panel /admin). */
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(trim(email)) and position('@' in email) > 1),
  plan_code text not null default 'basic' references public.plans (code),
  trial_days integer not null default 30 check (trial_days between 1 and 366),
  expires_at timestamptz not null default now() + interval '30 days',
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create unique index invitations_pending_email_idx on public.invitations (email) where used_at is null;

-- ───────────────────────── Catálogo comercial ─────────────────────────

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  kind text not null check (kind in ('person', 'company')),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  document_number text not null default '' check (document_number ~ '^(\d{8}|\d{11})?$'),
  phone text not null default '' check (char_length(phone) <= 30),
  email text not null default '' check (char_length(email) <= 160),
  address text not null default '' check (char_length(address) <= 200),
  contact_name text not null default '' check (char_length(contact_name) <= 120),
  notes text not null default '' check (char_length(notes) <= 1000),
  archived_at timestamptz,
  search_text text generated always as (private.normalize_search(name || ' ' || document_number || ' ' || phone || ' ' || contact_name)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, company_id)
);
create index clients_company_list_idx on public.clients (company_id, (archived_at is null), name);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  kind text not null check (kind in ('product', 'service')),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  code text not null default '' check (char_length(code) <= 40),
  description text not null default '' check (char_length(description) <= 1000),
  unit text not null check (char_length(btrim(unit)) between 1 and 30),
  unit_price numeric(14, 4) not null check (unit_price >= 0),
  currency text not null check (currency in ('PEN', 'USD')),
  category text not null default '' check (char_length(category) <= 60),
  archived_at timestamptz,
  search_text text generated always as (private.normalize_search(name || ' ' || code || ' ' || category)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, company_id)
);
create index products_company_list_idx on public.products (company_id, (archived_at is null), name);

-- ───────────────────────── Cotizaciones ─────────────────────────

create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  client_id uuid not null,
  -- Nombre del cliente al guardar/emitir (lista y búsqueda). En emitidas = copia histórica.
  client_name text not null,
  number text,
  status text not null default 'draft' check (status in ('draft', 'issued', 'sent', 'accepted', 'rejected', 'expired')),
  currency text not null check (currency in ('PEN', 'USD')),
  tax_mode text not null check (tax_mode in ('excluded', 'included', 'none')),
  tax_rate numeric(5, 2) not null check (tax_rate >= 0 and tax_rate <= 100),
  global_discount_type text not null check (global_discount_type in ('percent', 'amount')),
  global_discount_value numeric(14, 4) not null default 0 check (global_discount_value >= 0),
  items_total numeric(14, 2) not null default 0,
  global_discount numeric(14, 2) not null default 0,
  subtotal numeric(14, 2) not null default 0,
  tax numeric(14, 2) not null default 0,
  total numeric(14, 2) not null default 0,
  issue_date date not null,
  valid_until date not null,
  terms text not null default '' check (char_length(terms) <= 2000),
  payment_method text not null default '' check (char_length(payment_method) <= 600),
  notes text not null default '' check (char_length(notes) <= 2000),
  snapshot jsonb,
  template_version integer,
  issued_at timestamptz,
  duplicated_from uuid references public.quotations (id) on delete set null,
  search_text text generated always as (private.normalize_search(client_name || ' ' || coalesce(number, 'borrador'))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, company_id),
  unique (company_id, number),
  foreign key (client_id, company_id) references public.clients (id, company_id),
  check (valid_until >= issue_date),
  check ((status = 'draft') = (issued_at is null)),
  check ((status = 'draft') = (number is null)),
  check ((status = 'draft') = (snapshot is null))
);
create index quotations_company_date_idx on public.quotations (company_id, issue_date desc, created_at desc);
create index quotations_client_idx on public.quotations (company_id, client_id);

create table public.quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null,
  company_id uuid not null,
  position integer not null check (position > 0),
  product_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 1000),
  unit text not null check (char_length(unit) <= 30),
  quantity numeric(14, 3) not null check (quantity >= 0),
  unit_price numeric(14, 4) not null check (unit_price >= 0),
  discount_type text not null check (discount_type in ('percent', 'amount')),
  discount_value numeric(14, 4) not null default 0 check (discount_value >= 0),
  line_gross numeric(14, 2) not null,
  line_discount numeric(14, 2) not null,
  line_total numeric(14, 2) not null,
  unique (quotation_id, position),
  foreign key (quotation_id, company_id) references public.quotations (id, company_id) on delete cascade,
  foreign key (product_id, company_id) references public.products (id, company_id)
);
create index quotation_items_company_idx on public.quotation_items (company_id);

create table public.quotation_status_history (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null,
  company_id uuid not null,
  status text not null check (status in ('draft', 'issued', 'sent', 'accepted', 'rejected', 'expired')),
  changed_by uuid references auth.users (id) on delete set null,
  changed_at timestamptz not null default clock_timestamp(),
  foreign key (quotation_id, company_id) references public.quotations (id, company_id) on delete cascade
);
create index quotation_status_history_q_idx on public.quotation_status_history (quotation_id, changed_at);

/** Numeración correlativa por empresa (bloqueo de fila, sin count(*)). */
create table public.quotation_counters (
  company_id uuid primary key references public.companies (id) on delete cascade,
  next_number integer not null default 1 check (next_number > 0)
);

/** Consumo mensual. NO baja al archivar o eliminar nada. */
create table public.usage_counters (
  company_id uuid not null references public.companies (id) on delete cascade,
  period date not null,
  quotes_issued integer not null default 0 check (quotes_issued >= 0),
  primary key (company_id, period)
);

-- ───────────────────────── Triggers de updated_at ─────────────────────────

create trigger profiles_updated_at before update on public.profiles for each row execute function private.set_updated_at();
create trigger companies_updated_at before update on public.companies for each row execute function private.set_updated_at();
create trigger company_settings_updated_at before update on public.company_settings for each row execute function private.set_updated_at();
create trigger subscriptions_updated_at before update on public.subscriptions for each row execute function private.set_updated_at();
create trigger clients_updated_at before update on public.clients for each row execute function private.set_updated_at();
create trigger products_updated_at before update on public.products for each row execute function private.set_updated_at();
create trigger quotations_updated_at before update on public.quotations for each row execute function private.set_updated_at();

-- ───────────────────────── Membresía y reglas del plan ─────────────────────────

create or replace function private.is_member(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.company_members m
    where m.company_id = cid and m.user_id = (select auth.uid())
  )
$$;

/** Igual que is_member, pero acepta texto (rutas de Storage) sin fallar con valores inválidos. */
create or replace function private.is_member_text(cid text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when cid ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then private.is_member(cid::uuid)
    else false
  end
$$;

/** Empresa del usuario actual (en el MVP, una por usuario). Lanza `not_member` si no tiene. */
create or replace function private.current_company_id()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  cid uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not_member' using errcode = 'P0001';
  end if;
  select m.company_id into cid
  from public.company_members m
  where m.user_id = (select auth.uid())
  order by m.created_at
  limit 1;
  if cid is null then
    raise exception 'not_member' using errcode = 'P0001';
  end if;
  return cid;
end;
$$;

/** Plan vigente de la empresa (aunque esté vencido). */
create or replace function private.company_plan(cid uuid)
returns public.plans
language sql
stable
security definer
set search_path = ''
as $$
  select p.* from public.subscriptions s join public.plans p on p.code = s.plan_code where s.company_id = cid
$$;

/** Falla con `subscription_expired` si la suscripción no permite crear o modificar registros. */
create or replace function private.assert_can_write(cid uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.subscriptions s
    where s.company_id = cid
      and s.status in ('trial', 'active')
      and s.current_period_end > now()
  ) then
    raise exception 'subscription_expired' using errcode = 'P0001';
  end if;
end;
$$;

/**
 * Clientes y productos: valida suscripción (al crear o editar) y límite del plan
 * (al crear o restaurar). Archivar siempre está permitido.
 */
create or replace function private.enforce_catalog_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  plan public.plans;
  active_count integer;
  max_allowed integer;
  limit_code text := case tg_table_name when 'clients' then 'limit_clients' else 'limit_products' end;
  becomes_active boolean;
  content_changed boolean;
begin
  if tg_op = 'UPDATE' then
    content_changed := (to_jsonb(new) - 'archived_at' - 'updated_at' - 'search_text') is distinct from (to_jsonb(old) - 'archived_at' - 'updated_at' - 'search_text');
    becomes_active := old.archived_at is not null and new.archived_at is null;
  else
    content_changed := true;
    becomes_active := new.archived_at is null;
  end if;

  if content_changed then
    perform private.assert_can_write(new.company_id);
  end if;

  if becomes_active then
    -- Serializa altas simultáneas de la misma empresa para no exceder el límite.
    perform 1 from public.companies c where c.id = new.company_id for update;
    plan := private.company_plan(new.company_id);
    max_allowed := case tg_table_name when 'clients' then plan.max_clients else plan.max_products end;
    if tg_table_name = 'clients' then
      select count(*) into active_count from public.clients where company_id = new.company_id and archived_at is null and id <> new.id;
    else
      select count(*) into active_count from public.products where company_id = new.company_id and archived_at is null and id <> new.id;
    end if;
    if active_count >= coalesce(max_allowed, 0) then
      raise exception '%', limit_code using errcode = 'P0001', detail = coalesce(plan.name, '') || '|' || coalesce(max_allowed, 0);
    end if;
  end if;
  return new;
end;
$$;

create trigger clients_rules before insert or update on public.clients for each row execute function private.enforce_catalog_rules();
create trigger products_rules before insert or update on public.products for each row execute function private.enforce_catalog_rules();

-- ───────────────────────── Alta de usuarios (solo con invitación) ─────────────────────────

/**
 * Al crearse un usuario en Supabase Auth: exige una invitación vigente para su
 * correo y crea su perfil, su empresa, la configuración, la suscripción de
 * prueba y los contadores. Si no hay invitación, el registro se rechaza.
 */
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.invitations;
  cid uuid;
begin
  select * into inv
  from public.invitations i
  where i.email = lower(trim(new.email))
    and i.used_at is null
    and i.expires_at > now()
  order by i.created_at desc
  limit 1
  for update;

  if inv.id is null then
    raise exception 'invitation_required' using errcode = 'P0001';
  end if;

  insert into public.profiles (id, full_name)
  values (new.id, left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), 120));

  insert into public.companies default values returning id into cid;
  insert into public.company_members (company_id, user_id, role) values (cid, new.id, 'owner');
  insert into public.company_settings (company_id) values (cid);
  insert into public.quotation_counters (company_id) values (cid);
  insert into public.subscriptions (company_id, plan_code, status, current_period_start, current_period_end)
  values (cid, inv.plan_code, 'trial', now(), now() + make_interval(days => inv.trial_days));

  update public.invitations set used_at = now(), used_by = new.id where id = inv.id;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ───────────────────────── Motor de cálculos (paridad con money.ts) ─────────────────────────

/** Texto del usuario → numeric seguro (vacío/inválido → 0, negativos → 0). Igual que `toDecimal`. */
create or replace function private.to_num(value text)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  raw text := replace(regexp_replace(coalesce(value, ''), '\s', '', 'g'), ',', '.');
  n numeric;
begin
  if raw in ('', '.', '-', '-.') or raw !~ '^-?\d*\.?\d*$' then
    return 0;
  end if;
  n := raw::numeric;
  return greatest(n, 0);
end;
$$;

create or replace function private.apply_discount(base numeric, discount_type text, discount_value text)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  v numeric := private.to_num(discount_value);
begin
  if v = 0 then
    return 0;
  end if;
  if discount_type = 'percent' then
    return round(base * least(v, 100) / 100, 2);
  end if;
  return least(round(v, 2), base);
end;
$$;

/**
 * Calcula una cotización completa. Entrada: arreglo de líneas
 * [{quantity, unitPrice, discountType, discountValue}] y parámetros generales.
 * Salida: {lines:[{gross,discount,total}], itemsTotal, globalDiscount, subtotal, tax, total} (texto, 2 decimales).
 */
create or replace function private.calculate_totals(
  lines jsonb,
  global_discount_type text,
  global_discount_value text,
  tax_mode text,
  tax_rate text
)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  line jsonb;
  qty numeric;
  price numeric;
  gross numeric;
  disc numeric;
  items_total numeric := 0;
  out_lines jsonb := '[]'::jsonb;
  g_disc numeric;
  base numeric;
  rate numeric := private.to_num(tax_rate) / 100;
  v_subtotal numeric;
  v_tax numeric;
  v_total numeric;
begin
  for line in select * from jsonb_array_elements(coalesce(lines, '[]'::jsonb)) loop
    qty := round(private.to_num(line ->> 'quantity'), 3);
    price := round(private.to_num(line ->> 'unitPrice'), 4);
    gross := round(qty * price, 2);
    disc := private.apply_discount(gross, line ->> 'discountType', line ->> 'discountValue');
    items_total := items_total + (gross - disc);
    out_lines := out_lines || jsonb_build_array(jsonb_build_object(
      'gross', to_char(gross, 'FM999999999999990.00'),
      'discount', to_char(disc, 'FM999999999999990.00'),
      'total', to_char(gross - disc, 'FM999999999999990.00')));
  end loop;

  g_disc := private.apply_discount(items_total, global_discount_type, global_discount_value);
  base := items_total - g_disc;

  if tax_mode = 'excluded' then
    v_subtotal := base;
    v_tax := round(base * rate, 2);
    v_total := v_subtotal + v_tax;
  elsif tax_mode = 'included' then
    v_total := base;
    v_subtotal := round(base::numeric(40, 20) / (1 + rate), 2);
    v_tax := v_total - v_subtotal;
  else
    v_subtotal := base;
    v_tax := 0;
    v_total := base;
  end if;

  return jsonb_build_object(
    'lines', out_lines,
    'itemsTotal', to_char(items_total, 'FM999999999999990.00'),
    'globalDiscount', to_char(g_disc, 'FM999999999999990.00'),
    'subtotal', to_char(v_subtotal, 'FM999999999999990.00'),
    'tax', to_char(v_tax, 'FM999999999999990.00'),
    'total', to_char(v_total, 'FM999999999999990.00'));
end;
$$;

-- ───────────────────────── Cotizaciones: guardar y emitir ─────────────────────────

/**
 * Guarda (crea o reemplaza) un borrador a partir del borrador del frontend.
 * Recalcula SIEMPRE los importes. Uso interno de las RPC públicas.
 */
create or replace function private.upsert_draft(cid uuid, draft jsonb)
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
    if existing.status <> 'draft' then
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

/** Guarda un borrador. Los borradores NO consumen el límite mensual. */
create or replace function public.save_quotation_draft(p_draft jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := private.current_company_id();
begin
  perform private.assert_can_write(cid);
  return private.upsert_draft(cid, p_draft);
end;
$$;

/**
 * Emite la cotización en UNA transacción: valida suscripción y límite mensual,
 * recalcula importes, asigna el número correlativo, guarda la copia histórica,
 * el historial y el consumo. Si algo falla, no queda nada guardado.
 */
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
  v_company public.companies;
  v_settings public.company_settings;
  v_client public.clients;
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

  select * into v_company from public.companies where id = cid;
  select * into v_settings from public.company_settings where company_id = cid;
  select * into v_client from public.clients where id = q.client_id;

  update public.quotation_counters set next_number = next_number + 1 where company_id = cid returning next_number - 1 into n;
  if n is null then
    insert into public.quotation_counters (company_id, next_number) values (cid, 2);
    n := 1;
  end if;

  update public.quotations set
    number = v_settings.number_prefix || lpad(n::text, 4, '0'),
    status = 'issued',
    issued_at = now(),
    template_version = 1,
    client_name = v_client.name,
    snapshot = jsonb_build_object(
      'templateVersion', 1,
      'issuer', jsonb_build_object(
        'tradeName', v_company.trade_name,
        'legalName', v_company.legal_name,
        'ruc', v_company.ruc,
        'address', v_company.address,
        'phone', v_company.phone,
        'email', v_company.email,
        'logoPath', v_company.logo_path,
        'bankInfo', v_company.bank_info,
        'brandColor', v_company.brand_color),
      'client', jsonb_build_object(
        'kind', v_client.kind,
        'name', v_client.name,
        'documentNumber', v_client.document_number,
        'phone', v_client.phone,
        'email', v_client.email,
        'address', v_client.address,
        'contactName', v_client.contact_name))
  where id = qid;

  insert into public.quotation_status_history (quotation_id, company_id, status, changed_by) values (qid, cid, 'issued', (select auth.uid()));
  update public.usage_counters set quotes_issued = quotes_issued + 1 where company_id = cid and period = v_period;
  return qid;
end;
$$;

/** Cambia el estado de una cotización emitida (nunca automático). */
create or replace function public.change_quotation_status(p_id uuid, p_status text)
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
  if q.status = 'draft' or p_status not in ('sent', 'accepted', 'rejected', 'expired') then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;
  if q.status = p_status then
    return;
  end if;
  update public.quotations set status = p_status where id = p_id;
  insert into public.quotation_status_history (quotation_id, company_id, status, changed_by) values (p_id, cid, p_status, (select auth.uid()));
end;
$$;

/** Duplicar: crea un BORRADOR nuevo con los datos de la cotización (mecanismo de revisión). */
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

  insert into public.quotations (company_id, client_id, client_name, currency, tax_mode, tax_rate, global_discount_type, global_discount_value,
    items_total, global_discount, subtotal, tax, total, issue_date, valid_until, terms, payment_method, notes, duplicated_from)
  values (cid, src.client_id, coalesce(v_client_name, src.client_name), src.currency, src.tax_mode, src.tax_rate, src.global_discount_type,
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

/** Elimina un borrador. Las emitidas se conservan siempre. */
create or replace function public.delete_quotation_draft(p_id uuid)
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
    return;
  end if;
  if q.status <> 'draft' then
    raise exception 'already_issued' using errcode = 'P0001';
  end if;
  delete from public.quotations where id = p_id;
end;
$$;

/** Contadores del inicio: clientes y productos activos, cotizaciones registradas. */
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
    'quotations', (select count(*) from public.quotations where company_id = c.cid))
  from (select private.current_company_id() as cid) c
$$;

/** Plan, suscripción y consumo del negocio. */
create or replace function public.get_plan_usage()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'planCode', s.plan_code,
    'subscription', jsonb_build_object('planId', s.plan_code, 'status', s.status, 'startedAt', s.current_period_start, 'expiresAt', s.current_period_end),
    'clients', (select count(*) from public.clients where company_id = c.cid and archived_at is null),
    'products', (select count(*) from public.products where company_id = c.cid and archived_at is null),
    'quotesThisMonth', coalesce((select quotes_issued from public.usage_counters u where u.company_id = c.cid and u.period = private.lima_month(now())), 0),
    'users', (select count(*) from public.company_members m where m.company_id = c.cid))
  from (select private.current_company_id() as cid) c
  join public.subscriptions s on s.company_id = c.cid
$$;

-- ───────────────────────── Permisos (privilegios + RLS) ─────────────────────────
-- Supabase concede por defecto todo a anon/authenticated en `public`:
-- se revoca y se concede solo lo necesario, columna por columna donde aplica.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

alter table public.plans enable row level security;
alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.company_settings enable row level security;
alter table public.subscriptions enable row level security;
alter table public.invitations enable row level security;
alter table public.clients enable row level security;
alter table public.products enable row level security;
alter table public.quotations enable row level security;
alter table public.quotation_items enable row level security;
alter table public.quotation_status_history enable row level security;
alter table public.quotation_counters enable row level security;
alter table public.usage_counters enable row level security;

-- Funciones usadas dentro de las políticas.
grant execute on function private.is_member(uuid) to authenticated;
grant execute on function private.is_member_text(text) to authenticated;
grant execute on function private.normalize_search(text) to authenticated;

-- Planes: lectura para usuarios con sesión.
grant select on public.plans to authenticated;
create policy plans_read on public.plans for select to authenticated using (true);

-- Perfil propio. `is_platform_admin` no es editable por el usuario.
grant select on public.profiles to authenticated;
grant update (full_name, onboarded_at) on public.profiles to authenticated;
create policy profiles_read_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Empresa: solo miembros. Se crea en el alta (trigger), nunca desde el cliente.
grant select on public.companies to authenticated;
grant update (trade_name, legal_name, ruc, address, phone, email, bank_info, logo_path, brand_color) on public.companies to authenticated;
create policy companies_read on public.companies for select to authenticated using ((select private.is_member(id)));
create policy companies_update on public.companies for update to authenticated using ((select private.is_member(id))) with check ((select private.is_member(id)));

grant select on public.company_members to authenticated;
create policy company_members_read on public.company_members for select to authenticated using ((select private.is_member(company_id)));

grant select on public.company_settings to authenticated;
grant update (default_currency, tax_rate, tax_mode, number_prefix, validity_days, default_terms, payment_method, default_notes) on public.company_settings to authenticated;
create policy company_settings_read on public.company_settings for select to authenticated using ((select private.is_member(company_id)));
create policy company_settings_update on public.company_settings for update to authenticated using ((select private.is_member(company_id))) with check ((select private.is_member(company_id)));

-- Suscripción y consumo: solo lectura.
grant select on public.subscriptions to authenticated;
create policy subscriptions_read on public.subscriptions for select to authenticated using ((select private.is_member(company_id)));
grant select on public.usage_counters to authenticated;
create policy usage_counters_read on public.usage_counters for select to authenticated using ((select private.is_member(company_id)));

-- Clientes y productos: lectura, alta y edición por miembros (sin borrado: se archivan).
grant select on public.clients to authenticated;
grant insert (company_id, kind, name, document_number, phone, email, address, contact_name, notes) on public.clients to authenticated;
grant update (kind, name, document_number, phone, email, address, contact_name, notes, archived_at) on public.clients to authenticated;
create policy clients_read on public.clients for select to authenticated using ((select private.is_member(company_id)));
create policy clients_insert on public.clients for insert to authenticated with check ((select private.is_member(company_id)));
create policy clients_update on public.clients for update to authenticated using ((select private.is_member(company_id))) with check ((select private.is_member(company_id)));

grant select on public.products to authenticated;
grant insert (company_id, kind, name, code, description, unit, unit_price, currency, category) on public.products to authenticated;
grant update (kind, name, code, description, unit, unit_price, currency, category, archived_at) on public.products to authenticated;
create policy products_read on public.products for select to authenticated using ((select private.is_member(company_id)));
create policy products_insert on public.products for insert to authenticated with check ((select private.is_member(company_id)));
create policy products_update on public.products for update to authenticated using ((select private.is_member(company_id))) with check ((select private.is_member(company_id)));

-- Cotizaciones: solo lectura directa; toda escritura pasa por las RPC.
grant select on public.quotations to authenticated;
grant select on public.quotation_items to authenticated;
grant select on public.quotation_status_history to authenticated;
create policy quotations_read on public.quotations for select to authenticated using ((select private.is_member(company_id)));
create policy quotation_items_read on public.quotation_items for select to authenticated using ((select private.is_member(company_id)));
create policy quotation_status_history_read on public.quotation_status_history for select to authenticated using ((select private.is_member(company_id)));

-- invitations y quotation_counters: sin políticas (inaccesibles desde el cliente).

-- RPC públicas: solo usuarios con sesión.
grant execute on function public.save_quotation_draft(jsonb) to authenticated;
grant execute on function public.issue_quotation(jsonb) to authenticated;
grant execute on function public.change_quotation_status(uuid, text) to authenticated;
grant execute on function public.duplicate_quotation(uuid) to authenticated;
grant execute on function public.delete_quotation_draft(uuid) to authenticated;
grant execute on function public.get_home_counts() to authenticated;
grant execute on function public.get_plan_usage() to authenticated;

-- Las funciones nuevas no quedan ejecutables por defecto para anon/authenticated.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public, anon, authenticated;
