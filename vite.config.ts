/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Abre la conexión con Supabase mientras el navegador aún descarga la app
 * (ahorra el saludo inicial de la conexión en la primera consulta). Solo con la URL configurada.
 */
function preconnectSupabase(url: string | undefined): Plugin {
  return {
    name: 'cotiza:preconnect-supabase',
    transformIndexHtml() {
      if (!url) return []
      let origin: string
      try {
        origin = new URL(url).origin
      } catch {
        return []
      }
      return [{ tag: 'link', attrs: { rel: 'preconnect', href: origin, crossorigin: '' }, injectTo: 'head' }]
    },
  }
}

export default defineConfig(({ mode }) => {
  // Las variables del proceso (pruebas e2e) tienen prioridad sobre .env.local.
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env }
  return {
    plugins: [react(), tailwindcss(), preconnectSupabase(env.VITE_SUPABASE_URL)],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    // La app empieza solo en index.html (la carpeta visualize/ es otro programa, el visor local).
    optimizeDeps: { entries: ['index.html'] },
    server: { watch: { ignored: ['**/visualize/**'] } },
    build: {
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 900,
    },
    test: {
      environment: 'jsdom',
      globals: false,
      setupFiles: ['./tests/setup.ts'],
      include: ['tests/unit/**/*.test.{ts,tsx}', 'tests/db/**/*.test.ts', 'src/**/*.test.{ts,tsx}'],
      testTimeout: 30_000,
      hookTimeout: 60_000,
      // Cada archivo de tests/db levanta su propio PostgreSQL en memoria (PGlite):
      // demasiados a la vez agotan la memoria y el proceso se cae sin mensaje.
      maxWorkers: 4,
      css: false,
    },
  }
})
