# CLAUDE.md — Cotiza (Mini Cotizador Online SaaS)

Reglas permanentes del proyecto. Léelas antes de cambiar código.

## Estado actual

- **Fases 1 y 2 completadas. Fase 3 (Supabase) en curso**: el usuario aprobó el prototipo y pidió quitar los datos de prueba y conectar la base de datos (2026-12-06).
- **Ya no existe el modo demostración.** `src/services/api.ts` usa Supabase (RLS + RPC). Migraciones en `supabase/migrations/`.
- El proyecto Supabase lo crea **el usuario** con su cuenta ([docs/supabase-setup.md](docs/supabase-setup.md)). Sin `.env.local`, la app muestra "Falta conectar la base de datos".
- Proyecto Supabase real creado por el usuario (2026-12-06); `.env.local` ya existe. Las migraciones nuevas las aplica **el usuario** en el SQL Editor; la Edge Function `consulta-documento` (RUC/DNI vía Decolecta) la publica él.
- Registro **abierto** desde 2026-12-08 (D-30, migración `20261208000000_open_signup.sql`): cualquiera crea su cuenta (correo o Google) con 30 días de prueba del plan Básico. Las invitaciones (`invitations`) dan otro plan o más días; `private.signup_config.invite_only = true` vuelve a cerrar el registro. Lo decide el trigger en `auth.users`, no el frontend.
- Panel de administración `/admin` (D-32, migración `20261209000000_admin_panel.sql`): activar planes pagados, regalar días, suspender. Solo para `profiles.is_platform_admin` (se cambia por SQL); todo por RPC `admin_*`.
- App publicada en Vercel (`https://cotizac.vercel.app`, repo `vulcanoperu/cotizac`, rama `main`). Páginas públicas `/privacidad` y `/terminos` (D-31; datos en `src/features/legal/legalInfo.ts`).
- Roadmap y decisiones: [docs/roadmap.md](docs/roadmap.md).

## Comandos

```bash
npm run dev        # servidor de desarrollo
npm run build      # tsc -b + vite build (debe pasar sin errores)
npm run lint       # ESLint (debe quedar en 0 problemas)
npm test           # Vitest: unitarias, componentes y base de datos (tests/db con PGlite: RLS, RPC, paridad de cálculos)
npm run test:e2e   # Playwright: compila dist-e2e contra un Supabase SIMULADO (tests/e2e/fakeSupabase.ts) y usa :5199
```

Antes de dar algo por terminado: `npm run build && npm run lint && npm test && npm run test:e2e`.

## Stack (versiones fijadas en package.json)

React 19.3 · Supabase JS 2.120 · TypeScript 6.0 estricto (no 7: typescript-eslint exige <6.1) · Vite 8 · Tailwind 4 · React Router 8 (data router) · Zustand 5 · TanStack Query 5 · React Hook Form + Zod 4 · Motion 15 (`LazyMotion` + componentes `m`) · Lucide · Three/R3F/Drei (diferidos) · jsPDF + AutoTable (diferidos) · decimal.js · Vitest + PGlite (solo pruebas) · Playwright + axe.

Rive: **no instalado** (no hay recursos .riv; no inventar recursos). GSAP/Lottie: no usar.

## Reglas de código

1. **Dinero = string decimal + `decimal.js`.** Nunca `number` para importes. Todo cálculo pasa por `src/lib/currency/money.ts` (`calculateTotals`). Redondeo HALF_UP a 2 decimales por línea y por total. La vista previa, el PDF y los datos guardados usan el mismo `DocumentModel` (`features/quotations/documentModel.ts`). **La base de datos recalcula** con `private.calculate_totals`: si cambias `money.ts`, cambia la función SQL (la prueba `tests/db/money-parity.test.ts` lo exige). Los importes se leen de PostgREST como texto (`::text`), nunca como número JSON.
2. **No sumar monedas distintas.** Los indicadores muestran PEN y USD por separado (`MoneyByCurrency`).
3. **Fechas comerciales en `America/Lima`** (`src/lib/dates.ts`). Períodos = [desde, hasta).
4. **Las pantallas solo hablan con `src/services/api.ts`** (datos) y `src/services/auth.ts` (sesión) a través de hooks. Nunca usar `getSupabase()` desde una pantalla. Los errores de PostgreSQL se traducen en `fromDbError`; los de Auth en `services/auth.ts`.
5. **Animaciones:** usar `m.*` (no `motion.*`, el proyecto usa `LazyMotion strict`). Variantes y tiempos en `src/components/motion/tokens.ts`. Solo `transform`/`opacity`. Toda animación debe respetar "Reducir animaciones" (lo hace `MotionConfig` + clase `reduce-motion`). Cambio de pantalla en 3D (`page3dVariants`, roadmap D-24). **Sonidos:** solo vía `src/lib/sound.ts` (Web Audio, sin archivos); acciones especiales con `data-sound` (eliminar = `trash`); los avisos suenan solos. Ver docs/design-system.md § Sonido.
6. **3D:** solo vía `<Scene3D fallback={...}>`. Siempre con ilustración SVG equivalente. Se desactiva sin WebGL, en pantallas < 768 px, dispositivos modestos o por preferencia.
7. **Colores:** solo tokens (`bg-primary`, `text-ink-2`, `text-success-ink`…). Texto sobre fondos `*-soft` usa los tokens `*-ink`. Nada de hex sueltos en componentes (excepciones: el documento comercial, que es siempre blanco, las ilustraciones SVG, el logotipo y el logo oficial de Google).
8. **Accesibilidad:** etiquetas visibles, áreas táctiles ≥ 44 px (botones principales 56 px), estados con icono + texto, foco visible, sin modales (usar páginas; el aviso de "salir sin guardar" es un panel no bloqueante). Las cuadrículas adaptables deben declarar `grid-cols-1` en móvil (evita desbordamiento horizontal).
9. **Lenguaje:** español natural ("Agregar cliente", "Revisa estos datos"). Nunca mostrar errores técnicos: usar `AppError` / `toUserError`.
10. **Divulgación progresiva:** campos secundarios dentro de `<Disclosure>` ("Más opciones").
11. **Cotizaciones emitidas:** se editan solo por la RPC `update_issued_quotation` (conserva el número, recalcula, renueva la copia histórica `snapshot`, vuelve a "Emitida" y registra "Editada"). Se eliminan con `delete_quotation` **solo si nunca se enviaron** (borrador o emitida sin Enviada/Aceptada/Rechazada/Vencida en el historial); las demás se archivan con `set_quotation_archived` y, archivadas, no se modifican hasta restaurarlas (D-23). Al eliminar, la próxima usa el número siguiente al más alto que quede (nunca por debajo del número inicial elegido en Configuración, D-25); nunca se renumeran las demás; no devuelve el cupo del mes (roadmap D-21). Duplicar crea una aparte con número nuevo. El estado nunca cambia automáticamente al descargar/compartir.
12. **Clientes y productos:** se eliminan con `delete_client` / `delete_product` **solo si nunca se usaron en una cotización** (ni en un borrador); si no, se archivan (D-28). Nunca conceder DELETE directo.
13. No instalar dependencias sin justificarlas en `docs/roadmap.md` (Decisiones).
14. **Base de datos:** todo cambio va en una migración nueva en `supabase/migrations/` (nunca editar una ya aplicada). RLS en todas las tablas; escrituras de cotizaciones solo por RPC `SECURITY DEFINER` con `search_path = ''`; revocar lo que Supabase concede por defecto y conceder por columna. Cada regla nueva lleva su prueba en `tests/db/`.

## Decisiones fundamentales (resumen)

- Estado **"Emitida"** (`issued`) añadido a los 5 estados del brief: una cotización numerada que el usuario aún no confirmó haber enviado. **Aprobado por el usuario** (2026-12-06). Ver roadmap D-01.
- Borrador local persistente (`useDraft`, localStorage) del asistente de cotizaciones (también al editar una emitida: `editingNumber`); guardarlo en la BD es una acción explícita. Se borra al cerrar sesión o cambiar de usuario.
- **Sin modo rápido** (retirado a pedido del usuario, 2026-12-06): crear cotizaciones, clientes y productos es siempre un asistente paso a paso (`FormStepsFrame` + `useFormSteps` para clientes y productos). Editar un cliente o producto sigue siendo una sola página. Roadmap D-22.
- Nombre de producto **"Cotiza"** es provisional.

## Seguridad

Ver [docs/security.md](docs/security.md). Nunca: desactivar RLS, exponer `service_role`, confiar solo en el frontend, usar buckets públicos para documentos privados, pedir o guardar credenciales del usuario (las configura él en el panel de Supabase).
