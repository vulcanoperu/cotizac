# Conectar Cotiza con Supabase (paso a paso)

Esta guía la sigues **tú**, con tu cuenta de Supabase. Claude no tiene ni debe tener tus contraseñas, la contraseña de la base de datos ni la `service_role` key.

Tiempo estimado: 20 minutos.

---

## 1. Crear el proyecto

1. Entra a <https://supabase.com/dashboard> y pulsa **New project**.
2. Completa:
   - **Name:** `cotiza-beta`, por ejemplo.
   - **Database password:** genera una contraseña segura y **guárdala en tu gestor de contraseñas**. No la pegues en el proyecto ni en el chat.
   - **Region:** *South America (São Paulo)*, la más cercana a Lima.
3. Espera a que el proyecto termine de crearse (1–2 minutos).

## 2. Crear las tablas y la seguridad

Hay catorce archivos de migración en `supabase/migrations/`. Aplícalos **en orden** (por la fecha del nombre) y **una sola vez** cada uno.

**Opción A: editor SQL (la más simple).**

1. En el panel de Supabase abre **SQL Editor › New query**.
2. Abre `supabase/migrations/20261206000000_initial_schema.sql`, copia todo su contenido, pégalo y pulsa **Run**. Debe terminar con "Success".
3. Repite con `supabase/migrations/20261206000100_storage_logos.sql`.
4. Repite con `supabase/migrations/20261206000200_plan_limits.sql` (precios y límites de los planes).
5. Repite con `supabase/migrations/20261206000300_pro_users.sql` (plan Profesional con 5 usuarios).
6. Repite con `supabase/migrations/20261206000400_product_categories.sql` (categorías y subcategorías de productos).
7. Repite con `supabase/migrations/20261206000500_edit_delete_quotations.sql` (editar y eliminar cotizaciones emitidas).
8. Repite con `supabase/migrations/20261206000600_archive_quotations.sql` (archivar cotizaciones enviadas).
9. Repite con `supabase/migrations/20261206000700_quotation_start_number.sql` (número inicial de la numeración).
10. Repite con `supabase/migrations/20261207000000_delete_clients_products.sql` (eliminar clientes y productos que nunca se usaron).
11. Repite con `supabase/migrations/20261208000000_open_signup.sql` (registro abierto: cualquiera crea su cuenta sola).
12. Repite con `supabase/migrations/20261209000000_admin_panel.sql` (panel de administración: pagos y planes de cada cuenta).
13. Repite con `supabase/migrations/20261209000100_service_role_read.sql` (lectura para la llave secreta: solo la usa el visor local `visualize/`).
14. Repite con `supabase/migrations/20261222000000_blank_quotations.sql` (cotización en blanco: cliente escrito a mano). Aplícala **antes** de publicar la versión de la app que la usa.

Cuando se agregue una migración nueva, aplica solo esa: las anteriores ya están en tu proyecto.

**Opción B: línea de comandos.** La contraseña la escribes tú cuando la CLI te la pida.

```bash
npx supabase login
npx supabase link --project-ref TU_PROJECT_REF
npx supabase db push
```

> Ninguna de las migraciones borra datos. Están pensadas para un proyecto **nuevo**: si las aplicas sobre un proyecto que ya tiene tablas con los mismos nombres, fallarán sin cambiar nada.

## 3. Conectar la app

1. En el panel abre **Project Settings › API** (o **Data API** / **API Keys**).
2. Copia:
   - **Project URL**, por ejemplo `https://abcdxyz.supabase.co`.
   - **anon / public key**, o la **publishable key** si tu panel la muestra así.
3. En la carpeta del proyecto crea el archivo `.env.local` con:

   ```bash
   VITE_SUPABASE_URL=https://abcdxyz.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-clave-publica
   ```

4. Vuelve a iniciar la app (`npm run dev`).

**Nunca** pongas en `.env.local` la `service_role` key ni la contraseña de la base de datos. El archivo `.env.local` está excluido de git.

## 4. Configurar el acceso (Authentication)

En **Authentication › Sign In / Providers › Email**:

- **Enable email provider:** activado.
- **Confirm email:** activado (obligatorio).
- **Minimum password length:** `8`.

En **Authentication › URL Configuration**:

- **Site URL:** `http://localhost:5173` mientras pruebas. Cuando publiques, cambia esta dirección por la de tu dominio.
- **Redirect URLs:** agrega `http://localhost:5173/**`.

**No desactives** "Allow new users to sign up". Desde la migración `20261208000000_open_signup.sql` el registro es **abierto** (D-30). Para volver a cerrarlo (solo con invitación), en el SQL Editor: `update private.signup_config set invite_only = true;` (y `false` para abrirlo otra vez).

### Correos (importante antes de invitar a personas reales)

El correo que incluye Supabase sirve para pruebas, pero envía pocos mensajes por hora. Antes de la beta configura un SMTP propio en **Authentication › Emails › SMTP Settings** (por ejemplo Resend, Brevo o Amazon SES). Desde **Emails › Templates** puedes traducir los textos de los correos al español.

## 5. Invitaciones (opcional)

El registro es abierto: no hace falta invitar a nadie. Las invitaciones sirven para dar **otro plan o más días de prueba** a un correo, o para dejar entrar a alguien si cerraste el registro. En **SQL Editor** ejecuta:

```sql
insert into public.invitations (email, note)
values ('tu-correo@ejemplo.com', 'Dueño del proyecto');
```

- El correo va en **minúsculas**.
- La invitación vence en 30 días.
- Sin invitación, toda cuenta nueva recibe 30 días de prueba del plan Básico (se cambia en `private.signup_config`).

Para cambiar estos valores:

```sql
insert into public.invitations (email, plan_code, trial_days, expires_at)
values ('cliente@negocio.pe', 'basic', 60, now() + interval '14 days');
```

Luego, en la app:

1. **Crear cuenta** con ese correo.
2. Abre el correo de confirmación y pulsa el enlace. Te lleva a la configuración inicial.

## 6. (Opcional) Acceso con Google

1. Crea credenciales OAuth en Google Cloud Console (tipo "Web application"). El *redirect URI* es el que muestra Supabase en **Authentication › Providers › Google**.
2. Pega el *Client ID* y el *Client Secret* **en el panel de Supabase**, no en el proyecto.
3. En `.env.local` agrega `VITE_GOOGLE_AUTH_ENABLED=true`.

Con Google se aplican las mismas reglas: registro abierto o, si lo cerraste, solo con invitación (la pantalla de ingreso lo explica).

Para que **cualquier persona** pueda entrar con Google, publica la app en Google Auth Platform › **Público** › **Publicar app**. Google pide antes, en **Información de la marca**, la página principal (`https://cotizac.vercel.app`), la Política de Privacidad (`/privacidad`), las Condiciones (`/terminos`) y el dominio autorizado (`cotizac.vercel.app`). En Vercel, la variable `VITE_GOOGLE_AUTH_ENABLED` debe ser `true` (y volver a publicar).

## 7. (Opcional) Datos automáticos por RUC y DNI

Al registrar un cliente, el RUC carga la razón social y la dirección de SUNAT, y el DNI carga el nombre completo de RENIEC. Para eso se usa el servicio **Decolecta** (100 consultas gratis al mes). Sin este paso, la app funciona igual: los datos se escriben a mano.

1. Crea una cuenta en <https://decolecta.com> y copia tu **token** desde tu perfil.
2. En Supabase abre **Edge Functions › Secrets** y agrega:
   - **Name:** `DECOLECTA_TOKEN`
   - **Value:** tu token
   
   El token se guarda **solo en Supabase**: no va en `.env.local` ni en el chat.
3. En **Edge Functions** pulsa **Deploy a new function › Via Editor**:
   - **Nombre:** `consulta-documento` (exactamente así).
   - Borra el código de ejemplo y pega todo el contenido de `supabase/functions/consulta-documento/index.ts`.
   - Pulsa **Deploy function**.

   O desde la línea de comandos: `npx supabase functions deploy consulta-documento`.

   Si el panel la publicó con otro nombre (propone uno al azar, como `smart-processor`, y después no se puede cambiar), no hace falta repetirla: agrega `VITE_LOOKUP_FUNCTION=ese-nombre` en `.env.local` y reinicia la app.
4. En la configuración de la función, **desactiva "Verify JWT with legacy secret"** y guarda. La función ya comprueba la sesión por su cuenta con Supabase Auth, y con esa opción activa Supabase puede rechazar a usuarios con sesión válida.
5. En la app, agrega un cliente y escribe un DNI o un RUC: los datos aparecen en unos segundos.

La función solo responde a usuarios con sesión, así nadie ajeno gasta tus consultas. Cada número se consulta una sola vez por sesión.

## 8. Comprobar que todo funciona

- [ ] La app ya no muestra "Falta conectar la base de datos".
- [ ] Puedes crear tu cuenta y te llega el correo de confirmación.
- [ ] Al abrir el enlace llegas a "¡Bienvenido a Cotiza!".
- [ ] (Solo si cerraste el registro) Un correo **no** invitado ve "El registro está cerrado por ahora".
- [ ] Puedes registrar un cliente y un producto, emitir una cotización (COT-0001) y descargar el PDF.
- [ ] El inicio muestra cuántos clientes, productos y cotizaciones tienes.
- [ ] (Si hiciste el paso 7) Al escribir un RUC o DNI en "Agregar cliente" se cargan sus datos.
- [ ] "¿Olvidaste tu contraseña?" envía el correo y el enlace permite crear una nueva.

Si algo falla, anota el paso y el mensaje que viste en pantalla.

## Soporte: panel de administración (`/admin`)

Desde la migración `20261209000000_admin_panel.sql` las cuentas se gestionan en la app, en **Administración** (menú de tu perfil o Configuración). Ahí ves todas las cuentas, buscas por negocio, RUC o correo, y en cada una puedes:

- **Activar plan pagado:** eliges plan, duración (1, 3, 6 meses o 1 año), el monto cobrado, cómo pagó (Yape, Plin, transferencia…) y el N.° de operación. Si ya tenía un plan pagado vigente, el tiempo se suma; si no, cuenta desde hoy. Queda registrado el pago.
- **Regalar días:** alarga su período sin registrar un pago.
- **Suspender / reactivar:** la cuenta suspendida no puede crear ni modificar nada, pero conserva y puede ver sus datos.

Cada cambio queda en el **Historial** de la cuenta, con el nombre de quien lo hizo.

**Hacerte administrador** (solo una vez, en el **SQL Editor**; cambia el correo por el tuyo):

```sql
update public.profiles set is_platform_admin = true
where id = (select id from auth.users where email = 'TU_CORREO@ejemplo.com');
```

Cierra sesión y vuelve a entrar para que aparezca **Administración**. Nadie puede darse este permiso desde la app: solo con SQL. Para quitarlo, el mismo comando con `false`.

### Sin el panel (SQL)

Ejemplo para activar un año del plan Básico tras recibir el pago (no registra el pago ni el historial; mejor usa el panel):

```sql
update public.subscriptions s
set status = 'active', current_period_start = now(), current_period_end = now() + interval '1 year'
from public.company_members m join auth.users u on u.id = m.user_id
where s.company_id = m.company_id and u.email = 'cliente@negocio.pe';
```

## Pruebas: reiniciar una cuenta para ver la bienvenida otra vez

⚠ Borra datos de forma definitiva. Úsalo solo con cuentas de prueba.

Abre [supabase/scripts/reset_account.sql](../supabase/scripts/reset_account.sql), cambia `TU_CORREO@ejemplo.com` por el correo de la cuenta y ejecuta todo el script en el **SQL Editor**. Borra cotizaciones, clientes, productos, categorías y el consumo del mes; devuelve los datos del negocio, la configuración y la numeración a sus valores iniciales, y deja pendiente la bienvenida. Conserva el usuario, su contraseña y su plan. Si el negocio tiene más de un usuario, no hace nada.

Después, en la app: **cierra sesión y vuelve a entrar** (así también se borra la cotización a medio hacer guardada en el navegador).
