-- ════════════════════════════════════════════════════════════════════════
-- Panel de administración /admin (roadmap D-32, Fase 6)
--
-- · Administrador = perfil con `is_platform_admin = true`. Solo se marca desde el
--   SQL Editor (la app nunca puede cambiarlo):
--     update public.profiles set is_platform_admin = true
--     where id = (select id from auth.users where email = 'tu-correo@ejemplo.com');
-- · `payments`: pagos registrados a mano (Yape, Plin, transferencia…).
-- · `admin_audit_log`: cada acción de un administrador (quién, qué, cuándo).
-- · Todo pasa por funciones `admin_*` (SECURITY DEFINER) que comprueban que quien
--   llama es administrador. Ninguna tabla nueva es accesible directamente desde la app.
--
-- No borra datos. Se puede volver a ejecutar sin errores.
-- ════════════════════════════════════════════════════════════════════════

-- Estado anterior a una suspensión (para reactivar la cuenta como estaba).
alter table public.subscriptions add column if not exists status_before_suspension text
  check (status_before_suspension in ('trial', 'active'));

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  plan_code text not null references public.plans (code),
  months integer not null check (months between 1 and 36),
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null default 'PEN' check (currency in ('PEN', 'USD')),
  method text not null check (method in ('yape', 'plin', 'transfer', 'cash', 'other')),
  reference text not null default '' check (char_length(reference) <= 80),
  note text not null default '' check (char_length(note) <= 500),
  period_end timestamptz not null,
  recorded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists payments_company_idx on public.payments (company_id, created_at desc);
create index if not exists payments_created_idx on public.payments (created_at);

create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users (id) on delete set null,
  company_id uuid references public.companies (id) on delete set null,
  action text not null check (action in ('grant_plan', 'add_days', 'suspend', 'reactivate')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_company_idx on public.admin_audit_log (company_id, created_at desc);

alter table public.payments enable row level security;
alter table public.admin_audit_log enable row level security;
-- Sin políticas ni permisos: solo las funciones admin_* las leen y escriben.
revoke all on table public.payments from public, anon, authenticated;
revoke all on table public.admin_audit_log from public, anon, authenticated;

-- ───────────────────────── Comprobación de administrador ─────────────────────────

create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.is_platform_admin from public.profiles p where p.id = auth.uid()), false)
$$;

create or replace function private.assert_platform_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'not_admin' using errcode = 'P0001';
  end if;
end;
$$;

/** Estado real: una suscripción vencida se muestra como "expired" aunque su estado guardado sea trial o active. */
create or replace function private.effective_status(s public.subscriptions)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when s.status in ('trial', 'active') and s.current_period_end <= now() then 'expired'
    else s.status
  end
$$;

/** Resumen de una cuenta (negocio) para el panel. */
create or replace function private.admin_account_row(cid uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'companyId', c.id,
    'tradeName', c.trade_name,
    'legalName', c.legal_name,
    'ruc', c.ruc,
    'phone', c.phone,
    'companyEmail', c.email,
    'ownerName', coalesce(p.full_name, ''),
    'ownerEmail', coalesce(u.email, ''),
    'onboarded', p.onboarded_at is not null,
    'createdAt', c.created_at,
    'lastSignInAt', u.last_sign_in_at,
    'planCode', s.plan_code,
    'planName', pl.name,
    'status', private.effective_status(s),
    'periodStart', s.current_period_start,
    'periodEnd', s.current_period_end,
    'clients', (select count(*) from public.clients x where x.company_id = c.id and x.archived_at is null),
    'products', (select count(*) from public.products x where x.company_id = c.id and x.archived_at is null),
    'quotations', (select count(*) from public.quotations x where x.company_id = c.id and x.status <> 'draft'),
    'quotesThisMonth', coalesce((select uc.quotes_issued from public.usage_counters uc where uc.company_id = c.id and uc.period = private.lima_month(now())), 0)
  )
  from public.companies c
  join public.subscriptions s on s.company_id = c.id
  join public.plans pl on pl.code = s.plan_code
  left join lateral (
    select m.user_id from public.company_members m where m.company_id = c.id order by (m.role = 'owner') desc, m.created_at limit 1
  ) o on true
  left join public.profiles p on p.id = o.user_id
  left join auth.users u on u.id = o.user_id
  where c.id = cid
$$;

-- ───────────────────────── Funciones del panel ─────────────────────────

/** Números del encabezado: cuentas por estado, nuevas en 7 días e ingresos del mes (hora de Lima). */
create or replace function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  perform private.assert_platform_admin();
  select jsonb_build_object(
    'accounts', count(*),
    'trial', count(*) filter (where private.effective_status(s) = 'trial'),
    'active', count(*) filter (where private.effective_status(s) = 'active'),
    'expired', count(*) filter (where private.effective_status(s) = 'expired'),
    'suspended', count(*) filter (where private.effective_status(s) = 'suspended'),
    'newThisWeek', count(*) filter (where c.created_at > now() - interval '7 days'),
    'revenueThisMonth', (
      select coalesce(sum(pm.amount), 0)::text from public.payments pm
      where pm.currency = 'PEN' and private.lima_month(pm.created_at) = private.lima_month(now())
    )
  ) into result
  from public.companies c
  join public.subscriptions s on s.company_id = c.id;
  return result;
end;
$$;

/** Lista de cuentas con búsqueda (negocio, RUC, nombre o correo del dueño) y filtro por estado. */
create or replace function public.admin_list_accounts(p_search text default '', p_status text default 'all', p_page integer default 1, p_page_size integer default 20)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_size integer := least(greatest(coalesce(p_page_size, 20), 1), 100);
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_search text := '%' || replace(replace(replace(lower(btrim(coalesce(p_search, ''))), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  v_total integer;
  v_rows jsonb;
begin
  perform private.assert_platform_admin();
  if coalesce(p_status, 'all') not in ('all', 'trial', 'active', 'expired', 'suspended') then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;

  with matches as (
    select c.id, c.created_at
    from public.companies c
    join public.subscriptions s on s.company_id = c.id
    left join lateral (
      select m.user_id from public.company_members m where m.company_id = c.id order by (m.role = 'owner') desc, m.created_at limit 1
    ) o on true
    left join public.profiles p on p.id = o.user_id
    left join auth.users u on u.id = o.user_id
    where (coalesce(p_status, 'all') = 'all' or private.effective_status(s) = p_status)
      and (
        btrim(coalesce(p_search, '')) = ''
        or lower(c.trade_name) like v_search
        or lower(c.legal_name) like v_search
        or c.ruc like v_search
        or lower(coalesce(p.full_name, '')) like v_search
        or lower(coalesce(u.email, '')) like v_search
      )
  )
  select
    (select count(*) from matches),
    coalesce((
      select jsonb_agg(private.admin_account_row(x.id) order by x.created_at desc)
      from (select id, created_at from matches order by created_at desc, id limit v_size offset (v_page - 1) * v_size) x
    ), '[]'::jsonb)
  into v_total, v_rows;

  return jsonb_build_object('rows', v_rows, 'total', v_total, 'page', v_page, 'pageSize', v_size);
end;
$$;

/** Ficha de una cuenta: resumen, personas del negocio, pagos y acciones de administradores. */
create or replace function public.admin_get_account(p_company_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
begin
  perform private.assert_platform_admin();
  v_row := private.admin_account_row(p_company_id);
  if v_row is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  return v_row || jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('name', coalesce(p.full_name, ''), 'email', coalesce(u.email, ''), 'role', m.role) order by m.created_at)
      from public.company_members m
      left join public.profiles p on p.id = m.user_id
      left join auth.users u on u.id = m.user_id
      where m.company_id = p_company_id
    ), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pm.id, 'planCode', pm.plan_code, 'months', pm.months, 'amount', pm.amount::text, 'currency', pm.currency,
        'method', pm.method, 'reference', pm.reference, 'note', pm.note, 'periodEnd', pm.period_end, 'createdAt', pm.created_at,
        'recordedBy', coalesce((select pr.full_name from public.profiles pr where pr.id = pm.recorded_by), '')
      ) order by pm.created_at desc)
      from (select * from public.payments where company_id = p_company_id order by created_at desc limit 50) pm
    ), '[]'::jsonb),
    'activity', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'action', a.action, 'details', a.details, 'createdAt', a.created_at,
        'adminName', coalesce((select pr.full_name from public.profiles pr where pr.id = a.admin_id), '')
      ) order by a.created_at desc)
      from (select * from public.admin_audit_log where company_id = p_company_id order by created_at desc limit 50) a
    ), '[]'::jsonb)
  );
end;
$$;

/**
 * Activa un plan pagado y registra el pago. Si la cuenta ya tiene un plan pagado vigente,
 * los meses se suman al final del período actual (no pierde días); si no, cuentan desde hoy.
 */
create or replace function public.admin_grant_plan(
  p_company_id uuid,
  p_plan_code text,
  p_months integer,
  p_amount text,
  p_method text,
  p_reference text default '',
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.subscriptions;
  v_extend boolean;
  v_end timestamptz;
  v_amount numeric := round(private.to_num(p_amount), 2);
begin
  perform private.assert_platform_admin();
  if p_months is null or p_months not between 1 and 36 then
    raise exception 'invalid_months' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.plans where code = p_plan_code) then
    raise exception 'invalid_plan' using errcode = 'P0001';
  end if;
  if p_method is null or p_method not in ('yape', 'plin', 'transfer', 'cash', 'other') then
    raise exception 'invalid_method' using errcode = 'P0001';
  end if;

  select * into s from public.subscriptions where company_id = p_company_id for update;
  if s.company_id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  v_extend := s.status = 'active' and s.current_period_end > now();
  v_end := (case when v_extend then s.current_period_end else now() end) + make_interval(months => p_months);

  update public.subscriptions
  set plan_code = p_plan_code,
      status = 'active',
      status_before_suspension = null,
      current_period_start = case when v_extend then current_period_start else now() end,
      current_period_end = v_end
  where company_id = p_company_id;

  insert into public.payments (company_id, plan_code, months, amount, method, reference, note, period_end, recorded_by)
  values (p_company_id, p_plan_code, p_months, v_amount, p_method, left(btrim(coalesce(p_reference, '')), 80), left(btrim(coalesce(p_note, '')), 500), v_end, auth.uid());

  insert into public.admin_audit_log (admin_id, company_id, action, details)
  values (auth.uid(), p_company_id, 'grant_plan', jsonb_build_object(
    'planCode', p_plan_code, 'months', p_months, 'amount', v_amount::text, 'method', p_method,
    'fromPlan', s.plan_code, 'fromStatus', private.effective_status(s), 'periodEnd', v_end));

  return public.admin_get_account(p_company_id);
end;
$$;

/** Regala días: alarga el período actual (o desde hoy si ya venció). Conserva el plan y el estado (prueba o pagado). */
create or replace function public.admin_add_days(p_company_id uuid, p_days integer, p_note text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.subscriptions;
  v_end timestamptz;
begin
  perform private.assert_platform_admin();
  if p_days is null or p_days not between 1 and 366 then
    raise exception 'invalid_days' using errcode = 'P0001';
  end if;
  select * into s from public.subscriptions where company_id = p_company_id for update;
  if s.company_id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if s.status = 'suspended' then
    raise exception 'account_suspended' using errcode = 'P0001';
  end if;

  v_end := greatest(s.current_period_end, now()) + make_interval(days => p_days);
  update public.subscriptions
  set current_period_end = v_end,
      status = case when s.status in ('trial', 'active') then s.status else 'trial' end
  where company_id = p_company_id;

  insert into public.admin_audit_log (admin_id, company_id, action, details)
  values (auth.uid(), p_company_id, 'add_days', jsonb_build_object('days', p_days, 'note', left(btrim(coalesce(p_note, '')), 500), 'periodEnd', v_end));

  return public.admin_get_account(p_company_id);
end;
$$;

/** Suspende (no puede crear ni modificar nada, pero conserva sus datos) o reactiva una cuenta. */
create or replace function public.admin_set_suspended(p_company_id uuid, p_suspended boolean, p_note text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.subscriptions;
begin
  perform private.assert_platform_admin();
  select * into s from public.subscriptions where company_id = p_company_id for update;
  if s.company_id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  if p_suspended then
    if s.status = 'suspended' then
      return public.admin_get_account(p_company_id);
    end if;
    update public.subscriptions
    set status_before_suspension = case when s.status in ('trial', 'active') then s.status else 'trial' end,
        status = 'suspended'
    where company_id = p_company_id;
  else
    if s.status <> 'suspended' then
      return public.admin_get_account(p_company_id);
    end if;
    update public.subscriptions
    set status = coalesce(s.status_before_suspension, 'trial'),
        status_before_suspension = null
    where company_id = p_company_id;
  end if;

  insert into public.admin_audit_log (admin_id, company_id, action, details)
  values (auth.uid(), p_company_id, case when p_suspended then 'suspend' else 'reactivate' end,
          jsonb_build_object('note', left(btrim(coalesce(p_note, '')), 500)));

  return public.admin_get_account(p_company_id);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function private.is_platform_admin() from public, anon, authenticated;
revoke all on function private.assert_platform_admin() from public, anon, authenticated;
revoke all on function private.effective_status(public.subscriptions) from public, anon, authenticated;
revoke all on function private.admin_account_row(uuid) from public, anon, authenticated;

revoke all on function public.admin_stats() from public, anon;
revoke all on function public.admin_list_accounts(text, text, integer, integer) from public, anon;
revoke all on function public.admin_get_account(uuid) from public, anon;
revoke all on function public.admin_grant_plan(uuid, text, integer, text, text, text, text) from public, anon;
revoke all on function public.admin_add_days(uuid, integer, text) from public, anon;
revoke all on function public.admin_set_suspended(uuid, boolean, text) from public, anon;

grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_list_accounts(text, text, integer, integer) to authenticated;
grant execute on function public.admin_get_account(uuid) to authenticated;
grant execute on function public.admin_grant_plan(uuid, text, integer, text, text, text, text) to authenticated;
grant execute on function public.admin_add_days(uuid, integer, text) to authenticated;
grant execute on function public.admin_set_suspended(uuid, boolean, text) to authenticated;
