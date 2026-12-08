import { defineConfig, devices } from '@playwright/test'

const PORT = 5199

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'es-PE',
    timezoneId: 'America/Lima',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } } },
    { name: 'movil', use: { ...devices['Pixel 7'] } },
  ],
  // La app se compila aparte (dist-e2e) apuntando a un Supabase SIMULADO (tests/e2e/fakeSupabase.ts):
  // las pruebas nunca tocan un proyecto real. Las variables del proceso tienen prioridad sobre .env.local.
  webServer: {
    command: `npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_ANON_KEY: 'e2e-sin-clave-real',
      VITE_GOOGLE_AUTH_ENABLED: 'false',
      // Las variables del proceso tienen prioridad sobre .env.local (que puede tener otro nombre).
      VITE_LOOKUP_FUNCTION: 'consulta-documento',
    },
  },
})
