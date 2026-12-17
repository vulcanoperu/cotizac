-- ════════════════════════════════════════════════════════════════════════
-- Lectura para la llave secreta (service_role) — visor local `visualize/`
--
-- Los proyectos nuevos de Supabase no conceden permisos sobre las tablas a
-- `service_role`. El visor local de solo lectura usa esa llave (que vive solo en la
-- computadora del administrador, nunca en la app ni en el navegador).
--
-- · Solo SELECT: la llave secreta sigue sin poder escribir ni borrar por la API.
-- · No cambia nada para `anon` ni `authenticated` (la app sigue igual, con RLS).
-- · No toca el esquema `private`.
--
-- No borra datos. Se puede volver a ejecutar sin errores.
-- ════════════════════════════════════════════════════════════════════════

grant usage on schema public to service_role;
grant select on all tables in schema public to service_role;
