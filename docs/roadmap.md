# Roadmap

Última actualización: 2026-12-06.

## Fases

| Fase | Estado |
|---|---|
| 1. Planificación técnica | ✅ Completada (docs/) |
| 2. Design System y prototipo navegable | ✅ Completada y aprobada (2026-12-06) |
| 3. Supabase (migraciones, RLS, RPC, Auth, Storage, pruebas de aislamiento) | 🔄 Código listo y probado — **falta que el usuario cree el proyecto y aplique las migraciones** ([guía](supabase-setup.md)) |
| 4. Implementación funcional con datos reales | ⏳ |
| 5. Documentos comerciales (PDF y cálculo ya existen en el prototipo; falta paridad con la BD) | ⏳ |
| 6. Panel administrativo `/admin` | ⏳ |
| 7. Pruebas (seguridad, rendimiento en móvil real, recuperación) | ⏳ |
| 8. Despliegue | ⏳ |

## Completado en la Fase 2

- Design System: tokens (claro + oscuro preliminar), tipografía, componentes, catálogo de movimiento, ilustraciones SVG clay originales, escena 3D diferida.
- 15 pantallas: acceso (+ recuperar), onboarding, inicio, clientes (lista, agregar/editar, perfil), productos (lista, agregar/editar), cotizaciones (lista, asistente de 3 pasos, rápida, vista previa/detalle, confirmación), configuración (4 secciones), Mi plan.
- Motor de cálculos con decimal.js (3 modalidades de IGV, descuentos por línea y general, redondeo HALF_UP).
- PDF real generado en el navegador (multipágina, encabezado repetido, pie con paginación).
- Compartir: Web Share API con archivo; si no hay soporte, descarga + WhatsApp con mensaje y aviso explícito de adjuntar el archivo.
- Reglas de negocio simuladas: numeración correlativa, copia histórica, borradores sin consumo, límites del plan, suscripción vencida (solo lectura), duplicar, historial de estados.

### Rediseño de las pantallas de acceso (2026-12-05, según diseños del usuario)

- 5 pantallas con el mismo marco (`AuthShell`): Ingresar, Crear cuenta, Recupera tu contraseña, Crea una nueva contraseña, Verifica tu correo.
- Flujos navegables: registro → verificación → onboarding; recuperar → enlace de prueba → nueva contraseña → ingresar (con aviso de éxito).
- Nuevo logotipo de etiqueta morada en toda la app (también el favicon).
- Ilustraciones clay propias (SVG) para cada pantalla.
- El acceso ya no carga la escena 3D.
- "Entrar a la demostración" se mantiene debajo de la tarjeta (solo prototipo).

### Rediseño de la configuración inicial (2026-12-05, según diseños del usuario)

- 5 pantallas:
  - ¡Bienvenido a Cotiza!
  - Paso 1: "Primero, conozcámonos" (cómo llamarte)
  - Paso 2: "Cuéntanos sobre tu negocio" (nombre, RUC, teléfono y correo comerciales)
  - Paso 3: "Dale tu toque personal" (logotipo y color, ambos opcionales; morado por defecto). La casilla "Personalizar más tarde" del diseño se quitó el 2026-12-06: el usuario no la entendía (parecía anunciar más campos) y sobraba, porque se puede continuar sin elegir nada y cambiarlo luego en Configuración › Mi negocio.
  - "¡Todo está listo!" con el resumen de la configuración
- Cada paso guarda al continuar. "Atrás" conserva lo escrito. El nombre del registro se propone en el paso 1.
- **Nuevo: color de las cotizaciones** (D-11). Se aplica a la vista previa y al PDF y también se cambia en Configuración › Mi negocio.
- Ilustraciones clay originales (SVG) para cada pantalla.
- La configuración inicial ya no carga la escena 3D.
- Se quitó la antigua pantalla final "¿Qué te gustaría hacer primero?": el diseño nuevo termina en "Ir al inicio".

### Rediseño del inicio (2026-12-05, según diseño del usuario)

- **Lanzador:**
  - "Hola, {nombre}" y "¿Qué quieres hacer hoy?".
  - Botón protagonista "Crear cotización": si hay un borrador en curso, dice "Continuar cotización" y ofrece "Empezar una nueva".
  - 3 accesos con íconos clay propios: Clientes, Productos, Cotizaciones.
  - Enlace discreto al modo rápido (o al asistente, según la preferencia).
- **Encabezado en cápsula flotante en toda la app:** menú centrado, separador, avatar con iniciales y nombre de pila. El menú de perfil muestra el nombre completo y el negocio.
- **Sin indicadores ni recientes (decisión del usuario, 2026-12-06):** se quitaron "Tu actividad" y "Cotizaciones recientes" del inicio, aunque el brief original los pedía ahí. El botón "Crear cotización" se redujo (64 px en móvil, 80 px en escritorio). En su lugar, cada acceso muestra el número de registros (`get_home_counts`). El resumen por período se eliminó al conectar Supabase. *Reemplazado por D-26: el usuario pidió de nuevo la actividad comercial en el inicio.*
- El inicio ya no carga la escena 3D. El 3D solo queda en la confirmación de cotización.

## Fase 3: conexión con Supabase (2026-12-06)

El usuario aprobó el prototipo y pidió quitar los datos de prueba y conectar la base de datos. Eligió:
- un proyecto en la nube creado por él
- registro solo con invitación
- mantener el estado "Emitida"

**Hecho:**
- **Sin datos de prueba en la app:** se eliminaron `src/services/demo/`, el acceso "Entrar a la demostración", la franja de "Prototipo" y "Restablecer datos de ejemplo".
- **Migraciones** (`supabase/migrations/`):
  - 14 tablas con RLS.
  - Privilegios por columna; se revoca lo que Supabase concede por defecto.
  - Funciones RPC transaccionales: `issue_quotation`, `save_quotation_draft`, `change_quotation_status`, `duplicate_quotation`, `delete_quotation_draft`, `get_home_counts`, `get_plan_usage`.
  - Triggers de límites del plan y de suscripción.
  - Alta de usuarios con invitación.
  - Bucket privado `logos`.
- **Auth real** (Supabase Auth): ingresar, crear cuenta, verificación por correo, reenviar, recuperar y nueva contraseña (solo con la sesión del enlace), cerrar sesión, "Cambiar contraseña" en Mi cuenta. Google se activa con una variable cuando el usuario lo configure.
- **`src/services/api.ts` reescrito sobre Supabase** con el mismo contrato; las pantallas no cambiaron, salvo acceso, configuración inicial e inicio.
- **Inicio:** cada acceso muestra cuántos clientes y productos activos y cuántas cotizaciones hay registradas (pedido del usuario).
- **Sin `.env.local`** la app muestra "Falta conectar la base de datos" en lugar de fallar.

**Verificado:**
- Contra PostgreSQL real en memoria (PGlite), con los esquemas `auth` y `storage` simulados y los privilegios por defecto de Supabase: aislamiento entre empresas, privilegios, reglas de negocio y paridad de cálculos.
- La interfaz completa contra un Supabase simulado en Playwright.

**No verificado aún** (requiere el proyecto del usuario):
- Que las migraciones se apliquen sin errores en Supabase real.
- El envío real de correos.
- Las URL de redirección.
- El acceso con Google.

## Pruebas realizadas (2026-12-06)

- `tsc -b`: 0 errores. `eslint`: 0 problemas. `vite build`: OK.
- Vitest: **88/88**:
  - **Base de datos (32, PGlite):**
    - registro solo con invitación (sin invitación, vencida, reutilizada)
    - aislamiento A/B: lectura, inserción con `company_id` ajeno, modificación, RPC con ids ajenos, Storage
    - privilegios: anónimo sin acceso, no volverse admin, no tocar suscripción/plan/consumo, no escribir cotizaciones directamente, no mover clientes de empresa, no llamar funciones internas
    - emisión: recálculo, numeración, copia histórica inmutable, emitida no editable, sin ítems no guarda nada, fechas
    - borradores sin consumo, estados con historial, duplicar
    - límite mensual, límite de clientes (también al restaurar), suscripción vencida
    - **paridad de cálculos SQL ↔ money.ts en 2 003 casos**
  - **Errores de acceso (6):** sin invitación, fallo de correo, sin conexión, credenciales, límite de intentos, recuperación sin revelar cuentas.
  - Resto: motor de cálculos, validaciones peruanas, fechas Lima, componentes, colores.
- Playwright: **74/74** en escritorio y móvil contra el Supabase simulado:
  - registro con invitación → enlace de verificación → configuración inicial
  - registro sin invitación
  - recuperación con enlace → nueva contraseña → ingresar
  - enlace vencido
  - ingresar (errores y acceso)
  - cerrar sesión
  - configuración inicial completa
  - contadores del inicio
  - flujo guiado con PDF
  - modo rápido
  - cliente nuevo desde el asistente
  - búsqueda sin tildes
  - axe + reflow en 14 rutas internas y 5 de acceso
- Revisión visual del inicio con contadores (escritorio y móvil).

## Pruebas de la Fase 2 (2026-12-05, histórico)


- `tsc -b`: 0 errores. `eslint`: 0 problemas.
- Vitest: **65/65**:
  - motor de cálculos
  - validaciones peruanas
  - fechas Lima
  - reglas de la capa de datos
  - componentes accesibles
  - validaciones de acceso
  - contraste de los 6 colores del documento
  - el color se conserva en cotizaciones emitidas
- Playwright: **68/68** en escritorio (1366×900) y móvil (Pixel 7):
  - configuración inicial completa con validaciones, "Personalizar más tarde" y "Atrás"
  - axe + reflow en cada paso de la configuración inicial
  - accesos del inicio a cada módulo y al modo rápido
  - flujo guiado completo con descarga de PDF
  - modo rápido
  - cliente nuevo desde el asistente
  - validaciones
  - app sin animaciones/3D
  - registro → verificación → onboarding
  - recuperación → nueva contraseña
  - axe WCAG 2.2 A/AA y reflow en 14 rutas internas + 5 de acceso
- Revisión visual con capturas de todas las pantallas en escritorio y móvil.

## Errores detectados y corregidos durante la fase

- (Fase 3) supabase-js 2.120 marca los errores HTTP 500 de Auth como "reintentables". La regla anterior decía "sin conexión" cuando el registro se rechazaba por falta de invitación (500 "Database error saving new user"). Lo detectó la prueba de punta a punta. Ahora se distingue por estado y mensaje y tiene prueba unitaria.

- Al emitir, el asistente se reiniciaba antes de navegar a la confirmación (el borrador se limpiaba demasiado pronto). Ahora se limpia al llegar a la confirmación.
- Desbordamiento horizontal en móvil por cuadrículas sin `grid-cols-1` (pista `auto` creciendo por texto truncado).
- Contraste insuficiente de insignias de estado sobre fondos suaves → tokens `*-ink`.
- Insignia de estado duplicada en móvil (`hidden` vs `inline-flex`).

## Limitaciones conocidas / pendientes

- **Proyecto real:** creado por el usuario el 2026-12-06, con las 2 primeras migraciones aplicadas y `.env.local` listo. Falta aplicar `20261206000200_plan_limits.sql`, invitarse y probar el registro real ([guía](supabase-setup.md)).
- **Invitaciones:** por ahora se crean con SQL en el panel de Supabase. El panel `/admin` llega en la Fase 6. Tablas `payments` y `admin_audit_log`: Fase 6.
- **Correos:** el SMTP de Supabase es solo para pruebas (pocos envíos por hora). Las plantillas están en inglés hasta que se traduzcan en el panel.
- "Continuar con Google" requiere credenciales OAuth que configura el usuario en Supabase (`VITE_GOOGLE_AUTH_ENABLED=true`).
- Cambio de correo: no disponible aún. Cambio de contraseña: por enlace al correo.
- Totales de la lista de cotizaciones: se suman en el navegador con una segunda consulta de hasta 10 000 filas. Si un negocio supera ese volumen, mover a una RPC.
- Un usuario = un negocio (MVP). La tabla `company_members` ya admite varios usuarios por negocio (planes Pro/Empresarial).
- Tema oscuro preliminar (no auditado con axe).
- Rive no instalado (no hay recursos `.riv`); las ilustraciones son SVG/3D propios.
- Landing page comercial y panel `/admin`: no construidos (fuera del alcance de las Fases 1–2).
- Cambio de correo/contraseña: requiere Supabase Auth (Fase 3).
- Lighthouse/LCP/INP no medidos aún en un móvil real de gama modesta.
- PDF con fuentes estándar (Helvetica, Latin-1): caracteres fuera de Latin-1 se sustituyen por "?". Si se necesita, incrustar una fuente (aumenta el tamaño del PDF).
- "Mi plan" muestra los 3 planes (2 como "Próximamente"); la landing deberá mostrar solo los disponibles.
- Objetivo "cotización en menos de 1 minuto": debe medirse con usuarios reales (no se da por cumplido).

## Decisiones técnicas

- **D-01 Estado "Emitida" (`issued`).** El brief define 5 estados y prohíbe marcar "Enviada" al descargar/compartir. Una cotización recién numerada necesita un estado propio hasta que el usuario confirme que la envió (botón explícito "Sí, marcar como enviada"). **Aprobado por el usuario (2026-12-06).**
- **D-02 TypeScript 6.0** en lugar de 7.0: typescript-eslint 8.74 exige `<6.1`.
- **D-03 decimal.js** para aritmética monetaria (dependencia justificada por el requisito de precisión).
- **D-04 3D solo en pantallas ≥ 768 px** con WebGL y sin ahorro de datos; en móvil la ilustración SVG es visualmente equivalente y evita ~245 KB gzip.
- **D-05 LazyMotion + `m`** para reducir el bundle inicial.
- **D-06 Borrador local persistente** compartido entre asistente y modo rápido; permite salir a registrar un cliente/producto y volver sin perder nada.
- **D-07 Logotipo** comprimido en el navegador a PNG/JPEG (formatos que jsPDF admite) ≈100 KB.
- **D-08 Nombre provisional "Cotiza".**
- **D-09 Contraseñas nuevas: mínimo 8 caracteres** (registro y nueva contraseña). Al ingresar solo se exige que no esté vacía. En la Fase 3 se configura el mismo mínimo en Supabase Auth.
- **D-10 Logotipo de etiqueta morada** (según los diseños de acceso del usuario), aplicado en toda la app. Los diseños de la configuración inicial muestran otro logotipo (cubo y documento); se mantuvo la etiqueta por coherencia. *Pendiente de confirmar.*
- **D-11 Color de las cotizaciones** (`companies.brand_color`):
  - 6 colores fijos (no un selector libre) para garantizar contraste AA en el documento.
  - Se copia en la copia histórica al emitir, así las cotizaciones emitidas no cambian de color.
  - Los datos guardados sin color usan el morado.

- **D-12 Registro solo con invitación** (decisión del usuario, 2026-12-06):
  - Lista de correos invitados (`invitations`) validada por un trigger `after insert` en `auth.users`. Sin invitación vigente, Supabase rechaza el alta. También aplica a Google.
  - No se usa código: la verificación del correo ya prueba que la persona controla esa dirección.
  - El mismo trigger crea el perfil, el negocio, la configuración, 30 días de prueba del plan Básico y los contadores.
- **D-13 `@supabase/supabase-js`** (dependencia): cliente oficial de Auth, PostgREST y Storage. Flujo **implícito** para que los enlaces de correo funcionen aunque se abran en otro dispositivo.
- **D-14 `@electric-sql/pglite`** (solo desarrollo): PostgreSQL real en WASM para probar migraciones, RLS y RPC en cada `npm test`, sin Docker ni proyecto en la nube.
- **D-15 Supabase simulado en Playwright** (`tests/e2e/fakeSupabase.ts`): las pruebas de interfaz no tocan ningún proyecto real. No valida seguridad; eso es tarea de `tests/db`.
- **D-16 Logotipos en Storage privado** (`logos/{company_id}/{uuid}.png|jpg`):
  - Cada cambio sube un archivo nuevo. Los anteriores no se borran porque las cotizaciones emitidas guardan la ruta del logotipo vigente al emitir.
  - La app los descarga como data URL para la vista previa y el PDF.
- **D-17 Búsqueda sin tildes**: columna generada `search_text` (`private.normalize_search`, sin extensión `unaccent`), con la misma normalización que el frontend.
- **D-18 Precios y límites de los planes** (decisión del usuario, 2026-12-06; migraciones `20261206000200_plan_limits.sql` y `20261206000300_pro_users.sql`):

  | Plan | Al mes | Usuarios | Clientes / productos / cotizaciones al mes |
  |---|---|---|---|
  | Básico | S/ 10 | 1 | 50 |
  | Profesional | S/ 20 | 5 | 200 |
  | Empresarial | S/ 50 | 10 | 1 000 |

  - El precio anual se fijó en 10 veces el mensual (S/ 100, 200 y 500), igual que antes. *Pendiente de confirmar por el usuario.*
  - El límite de usuarios se muestra pero aún no se aplica: por ahora cada negocio tiene un solo usuario.
- **D-19 Datos automáticos por RUC/DNI** (pedido del usuario, 2026-12-06):
  - Servicio externo **Decolecta** (`api.decolecta.com/v1/sunat/ruc` y `/v1/reniec/dni`, 100 consultas gratis al mes). No es una dependencia npm: se llama desde la Edge Function `supabase/functions/consulta-documento`, que guarda el token como secreto (`DECOLECTA_TOKEN`) y solo atiende a usuarios con sesión.
  - En el formulario de clientes el documento va primero. Un DNI completa el nombre ("Nombres Apellidos", con mayúsculas iniciales); un RUC completa la razón social tal como figura en SUNAT y la dirección, y avisa si no está ACTIVO/HABIDO. Un RUC 20 cambia el tipo a "Empresa".
  - Se consulta solo al escribir un número válido, una vez por número y sesión (caché de TanStack Query). Si la búsqueda no está activada, se agotó o falla, se escribe a mano.
  - El nombre traído queda de **solo lectura** (no `disabled`: no se enviaría con el formulario) con el texto "Dato de SUNAT/RENIEC" y un botón de lápiz para editarlo. Sin mensaje de éxito: solo se avisa si no se encontró, si hubo un error o si el RUC no está ACTIVO/HABIDO.
  - Velocidad:
    - la función verifica la sesión localmente con las claves públicas del proyecto (JWKS, ES256/RS256) en lugar de consultar Supabase Auth (~0,35 s menos);
    - se "despierta" al abrir el formulario (`{ warmup: true }`, no gasta búsquedas);
    - el permiso CORS se recuerda 24 h.
  - 8 dígitos que empiezan como RUC (10/15/16/17/20) esperan 450 ms antes de buscarse como DNI, para no gastar una búsqueda mientras se escribe un RUC.
  - El usuario publicó la función desde el panel con el nombre `smart-processor`, que no se puede cambiar. Por eso la app usa `VITE_LOOKUP_FUNCTION` (por defecto `consulta-documento`). "Verify JWT with legacy secret" debe estar desactivado: el proyecto firma las sesiones con ES256.
  - Las conversiones son funciones puras probadas en `tests/unit/document-lookup.test.ts`; el Supabase simulado de Playwright usa esas mismas funciones.
  - *Sin verificar contra Decolecta real* hasta que el usuario cree su token y publique la función.

- **D-20 Categorías y subcategorías de productos** (pedido del usuario, 2026-12-06; migración `20261206000400_product_categories.sql`):
  - Tabla `product_categories` de dos niveles. El producto apunta a una categoría o a una subcategoría (`category_id`). Dos niveles bastan para un pequeño negocio y mantienen simples los filtros y la lista.
  - `products.category` (texto) se conserva como ruta legible calculada por la base de datos: la búsqueda y la lista la usan sin consultas extra. Las categorías escritas antes a mano se convirtieron en categorías reales.
  - Pantalla `/productos/categorias`: crear, renombrar y eliminar en la misma página (confirmación en línea, sin modales). Eliminar no borra productos: quedan sin categoría.
  - Formulario de producto: lista con rutas completas ("Impresos › Tarjetas"). Lista de productos: filtro por categoría, que incluye sus subcategorías.
  - Pruebas: `tests/db/categories.test.ts` (12) y `tests/e2e/categorias.spec.ts`.

- **D-21 Editar y eliminar cotizaciones emitidas** (pedido del usuario, 2026-12-06; migración `20261206000500_edit_delete_quotations.sql`). Reemplaza la regla "una emitida es inmutable; para corregir, duplicar":
  - **Editar** conserva el número. La base de datos recalcula, renueva la copia histórica con los datos actuales del negocio y del cliente, deja la cotización en "Emitida" (la versión nueva aún no se envió) y registra "Editada" en el historial. No consume cupo.
  - **Eliminar** (borrador o emitida): la próxima cotización usa el número siguiente al **más alto que quede**. Si se elimina la última, su número se vuelve a usar; si se elimina una anterior, ese número queda libre. **No se renumeran las demás**: sus números quizá ya están en manos de los clientes. La confirmación en pantalla explica cuál de los dos casos aplica.
  - Eliminar **no devuelve el cupo del mes**: si lo devolviera, se podría emitir, descargar y eliminar sin límite.
  - `quotations.number_seq` guarda el correlativo numérico (el texto lleva el prefijo, que el usuario puede cambiar). Se corrigió además el formato a partir de 10 000 (`lpad` recortaba dígitos).
  - Pruebas: `tests/db/edit-delete.test.ts` (13) y `tests/e2e/editar-eliminar.spec.ts`.

- **D-22 Sin modo rápido: todo se crea paso a paso** (pedido del usuario, 2026-12-06). Reemplaza la preferencia "Asistente / Modo rápido" (D-06):
  - Se eliminaron la pantalla de cotización rápida, la preferencia en Apariencia y los accesos desde el inicio y el asistente. `/cotizaciones/rapida` redirige al asistente para no romper enlaces guardados.
  - **Agregar cliente**: 3 pasos (Documento → Nombre y teléfono → Datos adicionales). El primer paso ya muestra el nombre encontrado en RENIEC/SUNAT.
  - **Agregar producto**: 3 pasos (Qué vas a vender → Precio → Detalles opcionales).
  - Cada paso valida sus campos antes de avanzar; Enter equivale a "Continuar"; el título del paso recibe el foco; el indicador de progreso permite volver a pasos anteriores. Si al guardar hay un error, vuelve al paso de ese campo.
  - **Editar** un cliente o producto sigue siendo una sola página: corregir un dato no necesita recorrer pasos.

- **D-23 Archivar cotizaciones; eliminar solo las que el cliente no vio** (pedido del usuario, 2026-12-06; migración `20261206000600_archive_quotations.sql`). Ajusta D-21:
  - **Eliminar**: solo borradores y emitidas que **nunca se enviaron** (el historial no tiene Enviada, Aceptada, Rechazada ni Vencida). Una enviada que se editó vuelve a "Emitida", pero el cliente ya tiene una versión: tampoco se elimina.
  - **Archivar**: las demás. Se ocultan de "Mis cotizaciones" (sección "Archivadas"), conservan número e historial y se restauran. Una archivada no cambia de estado ni se edita (lo impide un trigger); sí se descarga, comparte y duplica.
  - Archivar y restaurar siempre están permitidos (también con la suscripción vencida, como en clientes y productos) y no tocan el cupo. Los indicadores de ventas siguen contando las archivadas; el contador del inicio, no.
  - Si todas las cotizaciones están archivadas, la lista lo dice y ofrece "Ver archivadas" (en vez de "Tu primera cotización").
  - Pruebas: `tests/db/archive.test.ts` (13) y `tests/e2e/editar-eliminar.spec.ts`.

- **D-24 Transiciones 3D y sonidos** (pedido del usuario, 2026-12-06: "transiciones o movimientos 3D estilo animaciones para niños" y sonidos en las interacciones):
  - Cambio de pantalla con giro 3D y rebote: entre secciones del menú gira como un cubo hacia el lado de la sección; al abrir un detalle salta como una tarjeta; al volver se guarda. La pantalla anterior sale en 170 ms y la nueva se puede usar enseguida. Se apaga con "Reducir animaciones" o "Ilustraciones 3D" (queda el desvanecimiento simple).
  - Sonidos sintetizados con Web Audio: **sin dependencias nuevas ni archivos de audio** (no hay recursos de sonido del usuario y no se inventan). Tacho de basura al eliminar, cajón al archivar o restaurar, "pop" al agregar, arpegio al guardar, tono bajo en errores, soplido al cambiar de pantalla, clic suave en botones. Interruptor "Sonidos" en Apariencia (activado por defecto). Nunca son la única señal.
  - Pruebas: `tests/unit/sound.test.ts`; la suite e2e completa corre con las transiciones activas.

- **D-25 Número inicial de la numeración** (pedido del usuario, 2026-12-06; migración `20261206000700_quotation_start_number.sql`):
  - Campo "Número inicial" en Configuración › Mis cotizaciones, junto al prefijo, con la vista previa del número ("Tu primera cotización será la COT-0120"). Útil si el negocio viene de otro sistema o de cotizaciones en papel.
  - Nunca menor que la emitida más alta + 1: así no se repiten números (lo valida la pantalla y la RPC `set_quotation_start_number`). Saltar hacia adelante sí se permite.
  - El número inicial es un **piso**: al eliminar, la numeración vuelve al siguiente libre, pero nunca por debajo de él (`quotation_counters.start_number`; `delete_quotation` redefinida). La confirmación de eliminar lo explica.
  - Pruebas: `tests/db/start-number.test.ts` (7) y `tests/e2e/editar-eliminar.spec.ts`.

- **D-26 Nuevo inicio** (diseño enviado por el usuario, 2026-12-06):
  - Saludo y botón principal "Crear / Continuar cotización" (con "Tienes una cotización pendiente. Empezar una nueva").
  - "O puedes agregar:" con dos tarjetas, **Cliente** y **Producto**, que abren el asistente de alta y muestran cuántos hay registrados. Las listas se abren desde el menú (se quitó la tarjeta de Cotizaciones).
  - **Mi actividad comercial**, con selector de período (este mes, mes anterior, este año, año anterior; por fecha de emisión en Lima): Total cotizado (emitidas en cualquier estado), Total aceptado y Por responder (emitidas o enviadas sin respuesta, sin las archivadas). Soles y dólares en líneas separadas, nunca sumados. Importes del resumen sin ".00" cuando son enteros (S/ 2,450; con céntimos si los tiene). Tres columnas también en móvil, como el diseño.
  - Aspecto ajustado al diseño (2026-12-06): saludo moderado sin destellos, botón morado sólido sin divisor, "Empezar una nueva" como enlace en línea.
- **D-27 Menú principal, pie de página y Ayuda** (pedido del usuario, 2026-12-06):
  - Menú principal como el diseño: barra blanca de lado a lado, logotipo en contorno (`BrandMark variant="line"`), secciones en texto y la actual con su icono, perfil con iniciales y nombre (sin flecha). La barra inferior de móvil no cambia.
  - Pie de página (`AppFooter`) en todas las pantallas salvo el asistente de cotización (tiene su barra fija): enlaces a Ayuda, Configuración y Mi plan.
  - **Ayuda** (`/ayuda`): preguntas frecuentes por tema con buscador (sin tildes ni mayúsculas). Las respuestas describen reglas reales (`features/help/faq.ts`): si cambia una regla, se actualiza su respuesta. Acceso desde el pie, el menú de perfil y Configuración. Sin datos de contacto hasta que el usuario los defina.
- **Clientes sin DNI ni RUC** (pedido del usuario, 2026-12-07): el documento siempre fue opcional (BD: `document_number` vacío permitido), pero no era evidente. En el paso 1 de "Agregar cliente" hay una tarjeta "No tengo su DNI ni RUC" (o "No tengo su RUC" para empresas) que descarta lo escrito y pasa al nombre; el paso 2 lo recuerda con "Agregar documento" para volver. La ficha de un cliente sin documento ofrece "Agregar DNI o RUC". La cotización y el PDF simplemente omiten el documento. En el asistente de cotización, el cliente elegido muestra "Editar datos" (o "Editar datos o agregar DNI/RUC"), que abre la edición y vuelve a la cotización al guardar. Si en el buscador de clientes de la cotización se escribe un DNI o RUC válido que no está entre los clientes, se consulta RENIEC/SUNAT (tras una pausa de 400 ms; misma caché que el formulario, así no se cobra dos veces) y se ofrece "Registrarlo como cliente", que abre el formulario con `?documento=` y los datos cargados. Sin cambios en la base de datos.
- **DNI y RUC exactos** (pedido del usuario, 2026-12-07): DNI = exactamente 8 números; RUC = exactamente 11 números y dígito verificador de SUNAT (`documentNumberError` en `lib/validation/peru.ts`). Persona = campo "DNI"; Empresa = campo "RUC" (sin selector aparte: el usuario lo pidió quitar por redundante, 2026-12-07). Una persona con RUC 10 se registra como Empresa; las personas guardadas antes con RUC lo conservan al editarlas. Un RUC buscado desde la cotización llega al formulario como Empresa. Campo común `DocumentNumberField` (solo números, largo máximo exacto, contador "5 de 8 números", aviso al salir del campo), también en el RUC de la bienvenida y de Mi negocio. La BD ya exigía 8 u 11 números. Arreglo de paso: `FieldShell` ya no recrea el campo al aparecer un error (el "temblor" usa `useAnimationControls`); antes el campo perdía el foco.
- **D-28 Eliminar clientes y productos** (pedido del usuario, 2026-12-07): se eliminan solo si **nunca** se usaron en una cotización (ni en un borrador); si ya se usaron, solo se archivan, como antes. Migración `20261207000000_delete_clients_products.sql`: RPC `delete_client` / `delete_product` (SECURITY DEFINER, `search_path = ''`, comprueban el negocio y el uso; la clave foránea es la última barrera → `in_use`). El DELETE directo sigue sin concederse. Eliminar libera el lugar en el límite del plan. Pantallas: botón "Eliminar" con confirmación en la misma página (`ConfirmDeletePanel`, sonido de tacho) en la ficha del cliente y al editar un producto; si está en uso, se explica por qué no se elimina. Al editar un producto, el pie del formulario solo tiene "Cancelar" y "Guardar cambios"; Archivar/Eliminar van en una tarjeta aparte debajo ("¿Ya no lo vendes?"), a pedido del usuario. Eliminar un cliente lo quita de la cotización a medio hacer de este dispositivo; un producto eliminado que seguía en ella se guarda como línea sin vínculo (con sus datos).
- **D-29 Velocidad** (pedido del usuario, 2026-12-07). El servidor de Supabase está en Oregón (us-west-2): cada consulta desde Perú tarda ~150–250 ms, así que lo que más importa es **no hacer consultas una tras otra**. Cambios (sin dependencias nuevas):
  - La empresa del usuario se pide **una sola vez** aunque varias pantallas la necesiten a la vez (antes, hasta 3 veces), y a la par que el perfil (antes, después).
  - El perfil (nombre, si terminó la configuración inicial) y la empresa se **recuerdan en el dispositivo** (`services/localCache.ts`, clave `cotiza.local.v1`): al volver a abrir la app se muestra al instante y se confirma con el servidor en segundo plano (si cambió, se recargan los datos). No son secretos: la seguridad sigue en RLS. Se borra al cerrar sesión o cambiar de usuario. La bienvenida (`/bienvenida`) solo se decide con el perfil confirmado.
  - Al navegar, cada pantalla **pide sus datos en el mismo momento del clic** (cargadores de ruta en `app/router.tsx` → `app/routePrefetch.ts`, con los mismos filtros que la pantalla: `clientsPageParams`, `productsPageParams`, `quotationsPageParams`), en paralelo con la animación de cambio de pantalla, en vez de esperar a que termine.
  - Con la app quieta, se descargan en segundo plano el código de las pantallas más usadas y la configuración de cotizaciones (`app/preload.ts`; no se hace con "ahorro de datos" o conexión 2G).
  - El asistente de cotización pide clientes y productos de entrada (`usePrefetchWizardLists`), sin esperar la configuración.
  - El HTML abre la conexión con Supabase (`preconnect`) mientras se descarga la app.
  - Medido con 200 ms simulados por consulta: tocar "Clientes" en el menú pasó de ~1,2 s a ~0,55 s; "Productos", de ~0,9 s a ~0,4 s; volver a abrir la app en Clientes/Productos/Nueva cotización, de ~1,0–1,5 s a ~0,4–0,5 s; consultas a la empresa repetidas, de 3 a 1.
  - Pendiente (decisión del usuario): mover el proyecto a una región más cercana (São Paulo, sa-east-1) reduciría cada consulta a ~60–90 ms; exige crear un proyecto nuevo y migrar los datos.
- **Reiniciar una cuenta de prueba:** `supabase/scripts/reset_account.sql` (manual, no es migración; probado en `tests/db/reset-account.test.ts`).

- **D-30 Registro abierto** (pedido del usuario, 2026-12-08; reemplaza el "solo con invitación" de la beta). Cualquiera crea su cuenta sola (correo y contraseña o Google) y empieza con 30 días de prueba del plan Básico. Migración `20261208000000_open_signup.sql` (re-ejecutable, no borra datos): `private.signup_config` (sin permisos para la app) con `invite_only` (interruptor para volver a cerrar), plan y días por defecto; `private.handle_new_user` usa la invitación vigente si existe (plan y días especiales, queda usada). Si el registro está cerrado y no hay invitación, la app dice "El registro está cerrado por ahora". Pruebas en `tests/db/security.test.ts` y `rerun-migrations.test.ts`.
- **D-31 Privacidad y Condiciones** (2026-12-08): páginas públicas `/privacidad` y `/terminos` (sin iniciar sesión), necesarias para publicar el acceso con Google. Texto base en español sencillo según la Ley N.° 29733; **no reemplaza la revisión de un abogado**. Datos editables (responsable, correo de contacto, fecha) en `src/features/legal/legalInfo.ts`. Enlaces en todas las pantallas de acceso, en el registro ("Al crear tu cuenta aceptas…") y en el pie de la app.
- **D-32 Panel de administración** (2026-12-08): `/admin` (lista de cuentas con resumen, búsqueda y filtro por estado) y `/admin/cuentas/:id` (datos, uso, activar plan pagado, regalar días, suspender/reactivar, pagos e historial). Administrador = `profiles.is_platform_admin`, que solo se cambia por SQL (la columna no se puede escribir desde la app). Todo pasa por RPC `admin_*` `SECURITY DEFINER` que exigen ser administrador (`private.assert_platform_admin`, error `not_admin`); las tablas `payments` y `admin_audit_log` tienen RLS y ningún permiso directo. Activar un plan registra el pago (monto en texto decimal, método Yape/Plin/transferencia/efectivo/otro, N.° de operación): si la cuenta tiene un plan pagado vigente, se suma desde su vencimiento; si no, desde hoy. Una prueba o plan cuyo período terminó se muestra "Vencido" aunque nadie haya actualizado la fila (`private.effective_status`). Suspender guarda el estado anterior (`status_before_suspension`) para reactivar. Migración `20261209000000_admin_panel.sql`; pruebas en `tests/db/admin.test.ts` y `tests/e2e/admin.spec.ts`.
- **Visor local** (2026-12-09): carpeta `visualize/` (`npm run visor`, http://localhost:4000), a pedido del usuario: ve todos los datos de todas las cuentas con la llave secreta de Supabase, que solo lee un servidor Node en 127.0.0.1 (nunca el navegador). Solo GET, sin dependencias, excluido de Vercel; los proyectos nuevos de Supabase no dan permisos a `service_role`, así que la migración `20261209000100_service_role_read.sql` le concede **solo SELECT** en `public` (prueba `tests/db/service-role-read.test.ts`); `visualize/.env` no se sube a git.
- **D-33 Color de la app** (2026-12-17): en Apariencia y accesibilidad, selector "Color de la app" (Morado, Azul, Turquesa, Verde, Rosado, Gris oscuro). Es una preferencia de este dispositivo (`usePreferences.appColor`), como el tema; no se guarda en la base de datos. Solo cambia los tokens `--c-primary*` (claro y oscuro) desde `src/lib/appColors.ts`; el morado no escribe nada y deja mandar `index.css`. Distinto del color de las cotizaciones (Mi negocio, `brand_color` del negocio). Contraste comprobado en `tests/unit/app-colors.test.ts`; flujo en `tests/e2e/apariencia.spec.ts`. Las ilustraciones SVG/3D y la tarjeta de Mi plan siguen en morado. **Personalizado** (2026-12-17, a pedido del usuario): séptima opción con el selector de color del sistema (`<input type="color">`) y el código hex; `deriveCustomAppColor` calcula todos los tonos (claro y oscuro) con las mismas reglas de contraste y, si el color no se lee bien con texto blanco, lo oscurece lo justo y lo avisa. Se guarda en `usePreferences.customAppColor`. Sin dependencias nuevas (`src/lib/color.ts`).
- **D-34 Primeros pasos en el inicio** (pedido del usuario, 2026-12-22): quien llegaba por primera vez al inicio no sabía cómo comenzar. Mientras el negocio no tiene ninguna cotización (`get_home_counts`), el inicio muestra "Haz tu primera cotización en 4 pasos" (datos del negocio → cliente → producto o servicio → cotización) en lugar del botón, las tarjetas y la actividad. **Un solo paso a la vez con un único botón principal** (rediseño pedido por el usuario el mismo día: más gráfico y sin forma de equivocarse): un camino de 4 dibujos muestra lo listo, lo que sigue y lo que falta, y una cotización en miniatura se va llenando para ver dónde va cada dato. Si ya hay cliente y producto (o una cotización a medio hacer) pero falta un paso, se ofrece cotizar como acción secundaria. Explica que todo se llena una sola vez y que los datos del negocio van en la cabecera de todas las cotizaciones. El paso del negocio queda listo si están nombre comercial, razón social, RUC, dirección y teléfono o correo, **o** si la persona ya revisó y guardó Mi negocio (hay negocios sin RUC; se recuerda en el dispositivo, `businessReviewed`); nunca bloquea cotizar. Con cotizaciones hechas y datos faltantes, el inicio normal muestra un aviso con lo que falta. Al guardar cada uno se vuelve al inicio (`?volver=/`). Sin cambios en la base de datos. Componente `features/dashboard/FirstSteps.tsx`; prueba en `tests/e2e/primeros-pasos.spec.ts`.
- **D-35 Cotización en blanco** (pedido del usuario, 2026-12-22): para quien prefiere escribir todo a mano sin registrar cliente ni producto. Opción secundaria en dos lugares: bajo la tarjeta de la guía de primeros pasos y bajo "Crear cotización" en el inicio (se oculta si hay una cotización a medio hacer, para no borrar el avance). **No es un modo rápido** (D-22 sigue vigente): usa el mismo asistente de 3 pasos, con el cliente en un formulario corto (solo el nombre es obligatorio) y sin catálogo. Migración `20261222000000_blank_quotations.sql` (re-ejecutable): `quotations.client_id` admite vacío y `client_data` guarda al cliente escrito a mano (siempre uno de los dos); `private.clean_client_data` lo valida. Emitir, editar, duplicar y la copia histórica funcionan igual. **La app necesita la migración aplicada** (lee `client_data`). Pruebas: `tests/db/blank-quotations.test.ts` y `tests/e2e/cotizacion-en-blanco.spec.ts`.
- **Publicación** (2026-12-08): Vercel (`vercel.json`: SPA, caché de `/assets`, encabezados de seguridad), proyecto `cotizac`, conectado al repositorio `vulcanoperu/cotizac` (rama `main`): cada push publica. Variables `VITE_*` en el panel de Vercel (Production).

## Siguientes pasos

1. **Usuario:** seguir [docs/supabase-setup.md](supabase-setup.md):
   - crear el proyecto
   - aplicar las migraciones
   - crear `.env.local`
   - configurar Auth
   - invitarse
   - recorrer la lista de comprobación
2. Con el proyecto real: probar de punta a punta, traducir las plantillas de correo y configurar SMTP.
3. Fase 6: panel `/admin` (invitaciones, pagos manuales, suscripciones, auditoría).
