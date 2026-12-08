# Despliegue (Fase 8 — preparado, no ejecutado)

No se ha publicado nada. Ninguna infraestructura fue creada ni modificada.

## Frontend: Vercel (elegido por el usuario, 2026-12-08)

Archivos preparados: `vercel.json` (compila con `npm ci` + `npm run build`, publica `dist/`, toda dirección de la app abre `index.html`, caché de un año para `/assets/*`, encabezados de seguridad básicos) y `.vercelignore` (no sube `.env.local` ni carpetas de pruebas). La publicación la hace **el usuario** con su cuenta de Vercel.

1. Variables en Vercel › Project › Settings › Environment Variables (copiar los valores de `.env.local`; son públicas y seguras solo con RLS correcto): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_LOOKUP_FUNCTION`, `VITE_GOOGLE_AUTH_ENABLED`. Se leen al compilar: tras cambiarlas hay que volver a publicar.
2. Publicar: `npx vercel` (la primera vez inicia sesión y crea el proyecto) y `npx vercel --prod`. Alternativa: subir el repositorio a GitHub e importarlo en Vercel (publica solo en cada cambio).
3. Node: `engines.node >= 22` en package.json.
4. Pendiente: CSP restrictiva (self + dominio de Supabase), probarla antes de activarla (Google, PDF, logotipo en data URL).

## Backend: Supabase

- Migraciones versionadas en `supabase/migrations/`, aplicadas por el usuario ([guía](supabase-setup.md)). Nunca migraciones destructivas sin autorización.
- Al publicar: agregar el dominio en **Authentication › URL Configuration** (Site URL y Redirect URLs).
- SMTP externo para Auth.
- Respaldos: el plan gratuito no incluye PITR. Procedimiento previsto: `supabase db dump` (esquema + datos) programado (p. ej., GitHub Actions semanal) hacia almacenamiento externo cifrado, y prueba de restauración mensual en un proyecto aparte.

## Entornos

`local` (Supabase del usuario + `.env.local`) → `beta` (Supabase + Cloudflare, invitaciones) → `producción`. Ya no existen datos de demostración. Las pruebas de punta a punta usan un Supabase simulado y nunca un proyecto real.
