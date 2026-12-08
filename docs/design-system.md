# Design System — Playful Premium UI

Fuente de verdad: `src/styles/index.css` (tokens) y `src/components/motion/tokens.ts` (movimiento).

## Principios

Fintech amigable (40 %) · minimalismo premium (30 %) · gamificación emocional (15 %) · 3D/clay (15 %). Una acción principal por pantalla, divulgación progresiva, nada de sidebar ni modales.

## Color

| Token | Claro | Uso |
|---|---|---|
| `primary` | #6854D9 | Acción principal, marca (5.4:1 con blanco) |
| `accent` | #FFB86B | Acento cálido; texto encima siempre `on-accent` (#202438) |
| `success` | #16865D | Confirmación (4.6:1 con blanco) |
| `bg` / `surface` / `surface-2` | #F7F8FC / #FFFFFF / #F1F2F8 | Fondos |
| `ink` / `ink-2` / `ink-3` | #202438 / #50566E / #6B7189 | Texto principal / secundario (7:1) / terciario (solo sobre blanco) |
| `*-soft` | — | Fondos suaves de estado |
| `*-ink` | p. ej. success-ink #0B6343 | **Texto** sobre fondos `*-soft` (≥ 4.5:1) |

Tema oscuro: mismas claves bajo `.theme-dark` (versión preliminar). El claro es el predeterminado.

## Tipografía

Plus Jakarta Sans Variable (auto-alojada). Escala en `rem` (respeta zoom y "Texto más grande" = 112.5 %).
Títulos de página 30–36 px · secciones 22–28 px · cuerpo 17 px · etiquetas 15 px · botones 16–17 px · importes 28–40 px con cifras tabulares (`.tabular`).

## Forma y profundidad

Radios: controles 16 px, tarjetas 24 px, héroes 32 px. Sombras: `shadow-hair`, `shadow-soft`, `shadow-lift`, `shadow-clay`. Degradado solo en tarjetas protagonistas (héroe, plan, panel de acceso).

## Componentes

| Componente | Notas |
|---|---|
| `Button` / `ButtonLink` | `lg` 56 px (principal), `md` 48 px, `sm` 44 px. Variantes primary, secondary, ghost, accent, danger, success. Compresión al presionar (120 ms). `loading` con spinner y `aria-busy`. |
| `TextField`, `TextArea`, `SelectField` | Etiqueta visible siempre, "(opcional)", ayuda y error en lenguaje natural con sacudida suave (180 ms). |
| `DecimalField` | Teclado numérico, coma o punto, valor string. |
| `Segmented` | Radiogroup accesible (flechas). Sustituye selectores de 2–4 opciones. |
| `SearchField` | Debounce 250 ms, botón "Borrar búsqueda". |
| `Switch` | Fila completa clicable, `role="switch"`. |
| `Card`, `CardLink` | Elevación al pasar/seleccionar (200 ms). |
| `StatusBadge` | Icono + texto + color. Estados: Borrador, Emitida, Enviada, Aceptada, Rechazada, Vencida. |
| `Disclosure` | "Más opciones"; el contenido no se monta hasta abrir. |
| `ProgressSteps` | Pasos completados clicables. |
| `AnimatedMoney` | Contador 400 ms; el lector de pantalla recibe solo el valor final exacto. |
| `UsageMeter` | Consumo del plan con texto + barra + color. |
| `EmptyState`, `ErrorState`, `ListSkeleton`, `Toaster`, `LeaveGuard` | Estados del sistema. |
| Ilustraciones | `DocumentArt`, `PeopleArt`, `BoxArt`, `QuotesArt`, `SuccessArt`, `PlanArt`, `SearchEmptyArt`, `CloudOffArt` (SVG originales). |
| Ilustraciones de acceso | `QuoteAccessArt`, `NewAccountArt`, `RecoverArt`, `NewPasswordArt`, `VerifyEmailArt` (`components/illustrations/AuthIllustrations.tsx`): clay lavanda monocromático, rayos de destello, insignia morada con check o "+". |
| `AuthShell` | Marco de acceso: fondo `.auth-backdrop` con ondas, tarjeta compacta centrada (máx. 480 px, radio 36 px) e ilustración que asoma sobre ella; campos y botones conservan 56 px. Sin 3D (carga más liviana). Componentes: `PasswordField`, `GoogleButton`, `OrDivider`, `TextLink`, `AuthFooter`, `DemoAccess`. |
| `BrandMark` | Logotipo provisional: etiqueta de precio morada. `size="lg"` en las pantallas de acceso. |
| Ilustraciones de configuración inicial | `WelcomeArt`, `ProfileArt`, `StoreArt`, `PersonalizeArt`, `AllSetArt` (`OnboardingIllustrations.tsx`): lavanda con acentos dorados y verdes. Piezas comunes (degradados, insignias, estrellas, destellos) en `illustrations/clay.tsx`. |
| `ColorSwatches` | Color de las cotizaciones: 6 radios nativos con nombre accesible (Morado, Azul, Verde, Naranja, Rojo, Gris oscuro); selección con check + anillo + texto "Elegiste: …". Paleta en `lib/documentColors.ts` (contraste ≥ 4.5:1 sobre blanco y sobre su fondo suave, verificado en pruebas). |
| `LogoPicker variant="compact"` | Recuadro punteado "Agregar logotipo · Opcional" (configuración inicial). |
| Configuración inicial | `OnboardingBackdrop`, `OnboardingCard` (`wide` para dos columnas), `StepProgress` ("Paso N de 3" + barras), `StepTitle` (recibe el foco al cambiar de paso), `QuotePreviewMini` (ejemplo con el color elegido). |
| Inicio | Lanzador: saludo, botón protagonista "Crear cotización" (pastilla con degradado `primary → primary-strong`, 64/80 px de alto) y 3 accesos con `ClientsTileArt`, `ProductsTileArt`, `QuotesTileArt` (`HomeIllustrations.tsx`), cada uno con una pastilla `bg-primary-soft text-primary-ink` que muestra cuántos registros hay ("3 registrados"; en móvil solo el número y el resto para lectores de pantalla). Ondas de fondo (`BackdropWaves`) solo en esta ruta. |
| `TopNav` | Cápsula flotante (radio 28 px) con menú centrado, separador y avatar con iniciales + nombre de pila; el menú de perfil muestra nombre completo y negocio. |

## Movimiento

| Acción | Variante | Duración |
|---|---|---|
| Cambio de pantalla (app) | `page3dVariants`: gira como un cubo entre secciones del menú; al abrir un detalle salta como una tarjeta; al volver se guarda. Sin 3D: `pageFlatVariants` | sale 170 ms, entra con resorte (~400 ms) |
| Cambio de página (acceso) | `pageVariants` | 250 ms |
| Entrada de tarjetas | `staggerContainer` + `cardEnter` | 300 ms, escalonado 50 ms |
| Selección de tarjeta | `liftHover` | spring |
| Presionar botón | `pressTap` | 120 ms |
| Agregar / quitar ítem | `listItem` | 200 / 180 ms |
| Importe | `AnimatedMoney` | 400 ms |
| Pasos del asistente | `stepVariants` (dirección ±1) | 250 ms |
| Documento listo | Escena 3D "celebrate" | ~900 ms |
| Primera cotización | Confeti (`lib/celebrate.ts`) | ~900 ms, una sola vez |
| Error de formulario | `shake` | 180 ms |

Reducir movimiento: `prefers-reduced-motion` del sistema **o** preferencia de la app (`MotionConfig reducedMotion="always"` + clase `html.reduce-motion`). Nada depende de una animación para entenderse. El giro 3D también se apaga con "Ilustraciones 3D".

## Sonido

Sintetizados con Web Audio en `src/lib/sound.ts` (sin archivos ni dependencias). Breves y suaves; nunca son la única señal. Se apagan en Apariencia › "Sonidos".

| Momento | Sonido | Cómo se activa |
|---|---|---|
| Tocar un botón o enlace | `tap` | automático (un solo oyente de clic) |
| Opción, interruptor, Más opciones | `toggle` | automático |
| Cambio de pantalla | `navigate` (soplido) | `AppLayout` |
| Agregar un ítem | `add` | `data-sound="add"` |
| Eliminar | `trash` (papel, golpe y tapa de tacho) | `data-sound="trash"` + aviso con `{ sound: null }` |
| Archivar / restaurar | `archive` / `restore` (cajón) | `data-sound` + aviso con `{ sound: null }` |
| Guardado, emitido | `success` | `toast.success` |
| Error o dato faltante | `error` | `toast.error` y validación de pasos |
| Primera cotización | `celebrate` | `lib/celebrate.ts` |

`data-sound="none"` silencia un elemento.

## 3D

`Scene3D` → `DocumentScene` (R3F): papel y sello con `RoundedBox`/primitivas, materiales mate, luz difusa, `flat` (sin tone mapping, colores de marca fieles), `ContactShadows`. Renderizado bajo demanda: solo durante la entrada o al mover el puntero. Respaldo SVG siempre.
