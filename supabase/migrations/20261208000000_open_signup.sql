-- ════════════════════════════════════════════════════════════════════════
-- Registro abierto (roadmap D-30, pedido del usuario, 2026-12-08)
--
-- Antes: solo podían registrarse los correos invitados (tabla `invitations`).
-- Ahora: cualquier persona crea su cuenta sola (con correo y contraseña o con
-- Google) y empieza con 30 días de prueba del plan Básico.
--
-- · Las invitaciones siguen sirviendo para dar un plan o una prueba especial:
--   si hay una vigente para ese correo, se usa (y se marca como usada).
-- · Interruptor para volver a cerrar el registro (solo con invitación), en el SQL Editor:
--     update private.signup_config set invite_only = true;
--
-- No borra datos. Se puede volver a ejecutar sin errores.
-- ════════════════════════════════════════════════════════════════════════

create table if not exists private.signup_config (
  id boolean primary key default true check (id),
  invite_only boolean not null default false,
  default_plan_code text not null default 'basic' references public.plans (code),
  default_trial_days integer not null default 30 check (default_trial_days between 1 and 366)
);
insert into private.signup_config (id) values (true) on conflict (id) do nothing;

-- Solo el administrador (SQL Editor) la ve y la cambia.
revoke all on table private.signup_config from public, anon, authenticated;

/**
 * Al crearse un usuario en Supabase Auth: crea su perfil, su empresa, la configuración,
 * la suscripción de prueba y los contadores. Si tiene una invitación vigente, usa su plan
 * y sus días de prueba; si no, los de `private.signup_config`. Con `invite_only`, el
 * registro sin invitación se rechaza (`invitation_required`), como en la beta.
 */
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cfg private.signup_config;
  inv public.invitations;
  cid uuid;
begin
  select * into cfg from private.signup_config where id;

  select * into inv
  from public.invitations i
  where i.email = lower(trim(new.email))
    and i.used_at is null
    and i.expires_at > now()
  order by i.created_at desc
  limit 1
  for update;

  if inv.id is null and coalesce(cfg.invite_only, false) then
    raise exception 'invitation_required' using errcode = 'P0001';
  end if;

  insert into public.profiles (id, full_name)
  values (new.id, left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), 120));

  insert into public.companies default values returning id into cid;
  insert into public.company_members (company_id, user_id, role) values (cid, new.id, 'owner');
  insert into public.company_settings (company_id) values (cid);
  insert into public.quotation_counters (company_id) values (cid);
  insert into public.subscriptions (company_id, plan_code, status, current_period_start, current_period_end)
  values (
    cid,
    coalesce(inv.plan_code, cfg.default_plan_code, 'basic'),
    'trial',
    now(),
    now() + make_interval(days => coalesce(inv.trial_days, cfg.default_trial_days, 30))
  );

  if inv.id is not null then
    update public.invitations set used_at = now(), used_by = new.id where id = inv.id;
  end if;
  return new;
end;
$$;
