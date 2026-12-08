# Arquitectura

## Visión general

SPA en React servida como archivos estáticos (Cloudflare Workers Static Assets) que, a partir de la Fase 3, hablará directamente con Supabase (PostgreSQL + Auth + Storage) protegido por RLS. Las operaciones críticas (emitir cotización, cambios de plan, pagos) serán funciones RPC transaccionales en PostgreSQL.

```
Navegador ──► Cloudflare (estáticos) 
    │
    └──► Supabase: Auth · PostgREST (RLS) · RPC (SECURITY DEFINER auditadas) · Storage (logos privados)
```

Desde la Fase 3:
- `src/services/api.ts` usa Supabase (PostgREST con RLS y RPC). `src/services/auth.ts` usa Supabase Auth.
- `src/stores/session.ts` refleja la sesión (`startAuthListener`).
- Las reglas críticas (límites, numeración, copia histórica, recálculo, inmutabilidad) viven en PostgreSQL (`supabase/migrations/`).

En la Fase 2 esa capa estaba simulada en `localStorage`; se eliminó al conectar Supabase.

## Estructura de carpetas

```
src/
  app/            router.tsx (rutas diferidas), layouts/, providers/, routes/ (estados de ruta)
  components/
    ui/           Button, Card, StatusBadge, Skeleton, Pagination, ProgressSteps, Disclosure, AnimatedMoney, UsageMeter
    forms/        Field (TextField/TextArea/SelectField), DecimalField, Segmented, SearchField, Switch, LogoPicker
    feedback/     Toaster, EmptyState/ErrorState, LeaveGuard
    navigation/   TopNav (escritorio), BottomNav (móvil), PageHeader, BrandMark
    motion/       tokens.ts (catálogo de movimiento), features.ts (carga diferida)
    illustrations/ ilustraciones SVG clay originales (también respaldo del 3D)
    three/        Scene3D (salvaguardas) + DocumentScene (R3F, chunk aparte)
  features/
    auth/ onboarding/ dashboard/ clients/ products/ quotations/ settings/ subscriptions/
      hooks.ts    TanStack Query por funcionalidad
      schema.ts   Zod
  lib/            currency/ (motor de cálculos y formato), dates.ts (Lima), validation/peru.ts,
                  pdf/ (jsPDF diferido, compartir), images/ (compresión de logo), errors.ts, query-keys.ts
  services/       api.ts (datos, Supabase) + auth.ts (sesión, Supabase Auth)
  stores/         preferences, session (simulada), toasts — Zustand solo para estado global imprescindible
  styles/         index.css (design tokens)
  types/          domain.ts
tests/ unit/ e2e/
docs/
```

Cambio respecto a la estructura orientativa: no existe `src/hooks/` ni `src/utils/` genéricos grandes; los hooks viven junto a su funcionalidad (`features/*/hooks.ts`) para evitar archivos de responsabilidades mezcladas. `src/utils/` solo contiene `cn` y `safeReturn`.

## Rutas

| Ruta | Pantalla |
|---|---|
| `/login` | Ingresar (correo + contraseña, Google si está configurado) |
| `/registro` → `/verificar-correo` | Crear cuenta y verificar correo (simulados) |
| `/recuperar` → `/nueva-contrasena` | Recuperar contraseña y crear una nueva (simulados) |
| `/bienvenida` | Configuración inicial: bienvenida → 1. nombre → 2. negocio → 3. logotipo y color → resumen "¡Todo está listo!" (cada paso guarda al continuar) |
| `/` | Inicio |
| `/clientes`, `/clientes/nuevo`, `/clientes/:id`, `/clientes/:id/editar` | Clientes |
| `/productos`, `/productos/nuevo`, `/productos/:id/editar` | Productos y servicios |
| `/cotizaciones` | Mis cotizaciones (búsqueda, estado, período, paginación) |
| `/cotizaciones/nueva/:paso` (`cliente`, `productos`, `revisar`) | Asistente guiado |
| `/cotizaciones/rapida` | Redirige al asistente (el modo rápido se retiró, D-22) |
| `/cotizaciones/:id` | Vista previa / detalle, estados, historial, duplicar |
| `/cotizaciones/:id/lista` | "¡Tu cotización está lista!" |
| `/configuracion` (+ `/negocio`, `/cotizaciones`, `/cuenta`, `/apariencia`) | Configuración |
| `/mi-plan` | Mi plan |

Filtros y paginación viven en la URL (`?q=&p=&estado=`) → el botón "atrás" conserva el contexto. Los formularios que se abren desde el asistente reciben `?volver=` (validado con `safeReturn`, solo rutas internas).

## Motor de cálculos

`src/lib/currency/money.ts`, cubierto por `tests/unit/money.test.ts`.

1. Bruto de línea = round2(cantidad[3 dec] × precio[4 dec])
2. Descuento de línea: % → round2(bruto × %/100) (máx. 100 %) · monto → min(monto, bruto)
3. Suma de ítems − descuento general (mismas reglas) = base A
4. IGV:
   - **Sumar IGV**: subtotal = A; IGV = round2(A × tasa); total = A + IGV
   - **IGV incluido**: total = A; subtotal = round2(A / (1 + tasa)); IGV = total − subtotal (cuadra al céntimo)
   - **Sin IGV**: IGV = 0
5. Redondeo HALF_UP, resultados string con 2 decimales.

La función `private.calculate_totals` (PL/pgSQL, `NUMERIC`) replica exactamente estas reglas. La base de datos recalcula y guarda; la interfaz muestra lo guardado. La paridad se prueba en `tests/db/money-parity.test.ts` con 2 003 casos.

## Rendimiento

- Code splitting por ruta (cada pantalla es un chunk), layout autenticado diferido.
- Motion con `LazyMotion` (funciones de animación descargadas después del primer render).
- Three.js/R3F (~245 KB gzip) en chunk aparte, solo en pantallas ≥ 768 px, con WebGL y cuando la escena entra en pantalla; `frameloop="demand"`.
- jsPDF/AutoTable (~140 KB gzip) y canvas-confetti solo al usarse.
- Fuente Plus Jakarta Sans auto-alojada (variable, subconjuntos por `unicode-range`).
- Chunk inicial actual: ~135 KB gzip (React DOM + Router + Query + núcleo de Motion). Pendiente medir Lighthouse en móvil real (ver roadmap).
