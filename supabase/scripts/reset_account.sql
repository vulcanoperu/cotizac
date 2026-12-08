-- ════════════════════════════════════════════════════════════════════════
-- Cotiza — Reiniciar una cuenta para volver a probar la bienvenida
--
-- ⚠ BORRA DATOS DE FORMA DEFINITIVA. Solo para cuentas de prueba.
-- NO es una migración: se ejecuta a mano en el SQL Editor de Supabase.
--
-- Conserva: el usuario (correo y contraseña), su negocio (mismo id), su plan y
-- su periodo de prueba.
-- Borra: cotizaciones (con ítems e historial), clientes, productos, categorías
-- y el consumo del mes. Devuelve a los valores iniciales los datos del negocio,
-- la configuración de cotizaciones y la numeración, y marca la bienvenida como
-- pendiente.
-- Los archivos de logotipo quedan en Storage sin uso (Supabase no permite
-- borrarlos por SQL); se pueden borrar desde Storage → logos si se desea.
--
-- Uso: cambia el correo de la línea marcada y ejecuta todo el script.
-- ════════════════════════════════════════════════════════════════════════

do $$
declare
  v_email text := lower(trim('TU_CORREO@ejemplo.com'));  -- ← tu correo de acceso
  v_user uuid;
  v_company uuid;
  v_members integer;
begin
  select id into v_user from auth.users where lower(email) = v_email;
  if v_user is null then
    raise exception 'No existe un usuario con el correo %', v_email;
  end if;

  select company_id into v_company from public.company_members where user_id = v_user;
  if v_company is null then
    raise exception 'El usuario % no tiene negocio', v_email;
  end if;
  select count(*) into v_members from public.company_members where company_id = v_company;
  if v_members > 1 then
    raise exception 'El negocio tiene % usuarios: no se reinicia para no borrar datos de otros', v_members;
  end if;

  -- Datos comerciales (el orden respeta las claves foráneas).
  delete from public.quotations where company_id = v_company;          -- ítems e historial se borran en cascada
  delete from public.products where company_id = v_company;
  delete from public.product_categories where company_id = v_company;
  delete from public.clients where company_id = v_company;
  delete from public.usage_counters where company_id = v_company;

  -- Negocio, configuración y numeración a sus valores iniciales.
  update public.companies
    set trade_name = '', legal_name = '', ruc = '', address = '', phone = '', email = '',
        bank_info = '', logo_path = null, brand_color = 'violet'
    where id = v_company;
  delete from public.company_settings where company_id = v_company;
  insert into public.company_settings (company_id) values (v_company);
  delete from public.quotation_counters where company_id = v_company;
  insert into public.quotation_counters (company_id) values (v_company);

  -- La próxima vez que entre verá la bienvenida (conserva su nombre para sugerirlo).
  update public.profiles set onboarded_at = null where id = v_user;

  raise notice 'Cuenta % reiniciada', v_email;
end;
$$;
