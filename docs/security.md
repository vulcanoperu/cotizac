# Seguridad

## Estado en la Fase 3 (2026-12-06)

- **Autenticación real con Supabase Auth.** La sesión la guarda supabase-js (`cotiza.auth`). Al cambiar de usuario o cerrar sesión se vacían la caché de datos y el borrador local.
- **Registro**: abierto desde D-30; si se cierra (`private.signup_config.invite_only`), la base de datos exige invitación (trigger en `auth.users`), no el frontend. `private.signup_config` no es accesible desde la app (sin permisos para anon/authenticated).
- **RLS en las 14 tablas**, privilegios revocados y concedidos por columna, RPC `SECURITY DEFINER` con `search_path = ''` y funciones internas en el esquema `private` (no expuesto).
- **Verificado con PGlite** (`tests/db/security.test.ts`): aislamiento entre empresas y privilegios. Ver el punto 7 del plan.
- Logotipos en el bucket **privado** `logos`, solo lectura y alta por miembros, sin modificación ni borrado.
- La app solo conoce la URL y la clave pública. Las credenciales (contraseña de la base de datos, `service_role`, Google OAuth, SMTP) las configura el usuario en el panel de Supabase.
- `/nueva-contrasena` solo acepta la sesión creada por el enlace de recuperación (evento `PASSWORD_RECOVERY`).
- La recuperación no revela si un correo tiene cuenta.

**Pendiente:** repetir las pruebas de aislamiento con el cliente JS contra el proyecto real, auditar con el Security Advisor de Supabase, configurar SMTP y probar los límites de intentos.

## Estado en la Fase 2 (histórico)

- No había autenticación real ni backend. La "sesión" era un indicador en `localStorage`.
- No hay credenciales en el repositorio. `.env*` está en `.gitignore`; `.env.example` documenta las variables futuras.
- Redirecciones internas (`?volver=`) validadas con `safeReturn` (solo rutas que empiezan con `/` y no con `//`).
- Logos: validación de tipo (PNG/JPG/WEBP) y tamaño (≤ 8 MB de entrada), compresión a ≈100 KB en el navegador.
- PDF generado en el navegador; no se sube a ningún servidor.
- **Pantallas de acceso:**
  - "Recupera tu contraseña" no revela si el correo tiene cuenta ("Si … tiene una cuenta, recibirás un enlace").
  - "Reenviar correo" espera 60 s entre intentos.
  - Contraseñas nuevas de al menos 8 caracteres.
  - Campos con `autocomplete` correcto (`current-password` / `new-password`) para los gestores de contraseñas.

## Plan de la Fase 3 (implementado salvo lo indicado como pendiente)

1. **RLS en todas las tablas** expuestas. Política base: el usuario debe ser miembro de la empresa:
   ```sql
   create function private.is_member(cid uuid) returns boolean
   language sql stable security definer set search_path = '' as $$
     select exists (select 1 from public.company_members m
                    where m.company_id = cid and m.user_id = (select auth.uid()))
   $$;
   ```
   `clients`, `products`, `quotations`, `quotation_items`: `using (private.is_member(company_id))` y `with check` igual.
2. **Sin escritura directa** en `subscriptions`, `payments` (aprobación), `plans`, `usage_counters`, `quotation_counters`, `profiles.is_platform_admin`: solo RPC.
3. **Funciones SECURITY DEFINER** en esquema `private` o con `search_path = ''`, `revoke execute … from public, anon`, `grant` solo a `authenticated`, y verificación explícita de `auth.uid()` dentro.
4. **Límites del plan** en la base de datos (triggers/RPC), nunca solo en el frontend.
5. **Storage:** bucket privado `logos`, ruta `{company_id}/logo.*`, políticas por membresía; URLs firmadas.
6. **Panel /admin:** rol de plataforma; sin acceso general a datos comerciales de los negocios; acceso de soporte excepcional, autorizado y auditado.
7. **Pruebas de aislamiento** (bloqueantes del MVP): dos empresas A y B; con la sesión de A, intentar leer/escribir datos de B por id directo, por filtros manipulados, insertando `company_id` ajeno y llamando RPC con ids ajenos. Todo debe fallar. Ejecutar con pgTAP / supabase test y con el cliente JS.
8. Claves: solo `anon`/publishable en el frontend. `service_role` jamás en el cliente ni en el repositorio.
9. Consulta de RUC/DNI: el token de Decolecta vive solo en los secretos de Edge Functions (`DECOLECTA_TOKEN`). La función `consulta-documento` valida la sesión con Supabase Auth antes de consultar, valida el número (DNI 8 dígitos, RUC con dígito verificador) y devuelve solo nombre, dirección, estado y condición. No guarda las consultas: los datos solo quedan si el usuario guarda el cliente.
9. **Auth:**
   - Confirmación de correo obligatoria.
   - Mínimo de 8 caracteres.
   - Límites de intentos de Supabase activos.
   - Google OAuth con credenciales propias del proyecto (las aporta el usuario; nunca en el repositorio).
   - La página `/nueva-contrasena` solo acepta la sesión de recuperación (evento `PASSWORD_RECOVERY`).
10. Correo: SMTP externo configurado en Supabase Auth (el SMTP por defecto tiene límites de envío y no sirve para producción).
11. Registro de errores sin datos comerciales ni personales innecesarios.
