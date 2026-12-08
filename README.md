# Cotiza — cotizaciones profesionales en segundos

SaaS de cotizaciones para emprendedores y pequeños negocios del Perú (React + Supabase).

> **Antes de usarla:** conecta tu proyecto de Supabase siguiendo [docs/supabase-setup.md](docs/supabase-setup.md). Sin `.env.local`, la app muestra "Falta conectar la base de datos".

```bash
npm install
cp .env.example .env.local   # completa la URL y la clave pública de tu proyecto
npm run dev                  # http://localhost:5173
npm run build
npm test                     # unitarias + base de datos (PGlite)
npx playwright install chromium && npm run test:e2e   # interfaz contra un Supabase simulado
```

Documentación: [CLAUDE.md](CLAUDE.md) · [docs/supabase-setup.md](docs/supabase-setup.md) · [docs/architecture.md](docs/architecture.md) · [docs/design-system.md](docs/design-system.md) · [docs/database.md](docs/database.md) · [docs/security.md](docs/security.md) · [docs/deployment.md](docs/deployment.md) · [docs/roadmap.md](docs/roadmap.md)
