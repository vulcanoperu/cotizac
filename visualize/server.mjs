/**
 * Visor local de solo lectura de la base de datos de Cotiza.
 *
 * · Corre SOLO en esta computadora (127.0.0.1). No se publica en internet.
 * · La llave secreta de Supabase se lee de visualize/.env y NUNCA se envía al navegador:
 *   este servidor consulta a Supabase y la página solo habla con este servidor.
 * · Solo lectura: únicamente hace consultas GET; no existe ninguna función para cambiar o borrar datos.
 *
 * Uso: npm run visor   (o, dentro de esta carpeta: npm start)
 */
import { exec } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIR = dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.VISOR_PORT || 4000)
const ALLOWED_HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`])
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// ───────────────────────── Configuración ─────────────────────────

function readEnvFile(file) {
  if (!existsSync(file)) return {}
  const out = {}
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return out
}

/** Se lee en cada consulta: si pegas la llave, no hace falta reiniciar. */
function config() {
  const own = readEnvFile(join(DIR, '.env'))
  const app = readEnvFile(join(DIR, '..', '.env.local'))
  const url = (process.env.SUPABASE_URL || own.SUPABASE_URL || app.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '')
  const key = (process.env.SUPABASE_SECRET_KEY || own.SUPABASE_SECRET_KEY || '').trim()
  return { url, key }
}

class VisorError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function checkConfig({ url, key }) {
  if (!/^https?:\/\/[^\s/]+$/.test(url)) {
    throw new VisorError(500, 'Falta la dirección de Supabase. Escríbela en visualize/.env (SUPABASE_URL=https://xxxx.supabase.co).')
  }
  if (!key) throw new VisorError(500, 'Falta la llave secreta. Pégala en visualize/.env, en la línea SUPABASE_SECRET_KEY=')
  if (key.startsWith('sb_publishable_')) {
    throw new VisorError(500, 'Pegaste la llave pública (publishable). Este visor necesita la llave secreta (secret / service_role).')
  }
  if (key.startsWith('eyJ')) {
    let role = ''
    try {
      role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')).role
    } catch {
      throw new VisorError(500, 'La llave no es válida. Cópiala de nuevo desde Supabase, completa.')
    }
    if (role !== 'service_role') {
      throw new VisorError(500, 'Esa es la llave "anon" (pública). Este visor necesita la llave "service_role" (secreta).')
    }
  }
}

// ───────────────────────── Supabase (solo GET) ─────────────────────────

async function sbGet(cfg, path) {
  const headers = { apikey: cfg.key, Accept: 'application/json' }
  if (cfg.key.startsWith('eyJ')) headers.Authorization = `Bearer ${cfg.key}`
  let res
  try {
    res = await fetch(cfg.url + path, { method: 'GET', headers })
    if (res.status === 401 && !headers.Authorization) {
      headers.Authorization = `Bearer ${cfg.key}`
      res = await fetch(cfg.url + path, { method: 'GET', headers })
    }
  } catch {
    throw new VisorError(502, 'No se pudo conectar con Supabase. Revisa tu internet.')
  }
  const body = res.ok ? '' : await res.text().catch(() => '')
  if (res.status === 403 && body.includes('42501')) {
    throw new VisorError(
      403,
      'La llave es correcta, pero aún no tiene permiso de lectura. Ejecuta en el SQL Editor de Supabase la migración supabase/migrations/20261209000100_service_role_read.sql.',
    )
  }
  if (res.status === 401 || res.status === 403) {
    throw new VisorError(401, 'Supabase rechazó la llave. Revisa que pegaste la llave secreta completa.')
  }
  if (!res.ok) {
    const err = new VisorError(502, `Supabase respondió con un error (${res.status}).`)
    err.missing = res.status === 404 || /PGRST205|42P01|42703/.test(body)
    throw err
  }
  return res.json()
}

/** Lee todas las filas de una tabla, de 1000 en 1000. */
async function rest(cfg, table, select, { order = 'created_at.asc,id.asc', filter = '', optional = false } = {}) {
  const rows = []
  const size = 1000
  try {
    for (let offset = 0; ; offset += size) {
      const qs = `select=${encodeURIComponent(select)}${order ? `&order=${order}` : ''}${filter}&limit=${size}&offset=${offset}`
      const page = await sbGet(cfg, `/rest/v1/${table}?${qs}`)
      rows.push(...page)
      if (page.length < size) break
    }
  } catch (e) {
    if (optional && e.missing) return []
    throw e
  }
  return rows
}

async function authUsers(cfg) {
  const users = []
  for (let page = 1; ; page++) {
    const r = await sbGet(cfg, `/auth/v1/admin/users?page=${page}&per_page=1000`)
    const list = Array.isArray(r) ? r : r.users ?? []
    users.push(...list)
    if (list.length < 1000) break
  }
  return users.map((u) => ({
    id: u.id,
    email: u.email ?? '',
    created_at: u.created_at,
    last_sign_in_at: u.last_sign_in_at ?? null,
    email_confirmed_at: u.email_confirmed_at ?? null,
    providers: u.app_metadata?.providers ?? (u.app_metadata?.provider ? [u.app_metadata.provider] : []),
  }))
}

const strip = (rows, ...keys) =>
  rows.map((r) => {
    const o = { ...r }
    for (const k of keys) delete o[k]
    return o
  })

async function allData(cfg) {
  const [companies, settings, subscriptions, plans, members, profiles, users, clients, products, categories, quotations, payments] = await Promise.all([
    rest(cfg, 'companies', '*'),
    rest(cfg, 'company_settings', '*', { order: 'company_id.asc' }),
    rest(cfg, 'subscriptions', '*'),
    rest(cfg, 'plans', 'code,name,sort_order', { order: 'sort_order.asc' }),
    rest(cfg, 'company_members', '*', { order: 'created_at.asc' }),
    rest(cfg, 'profiles', 'id,full_name,onboarded_at,is_platform_admin,created_at'),
    authUsers(cfg),
    rest(cfg, 'clients', '*'),
    rest(cfg, 'products', '*,unit_price_text:unit_price::text'),
    rest(cfg, 'product_categories', 'id,company_id,parent_id,name', { optional: true }),
    rest(cfg, 'quotations', '*,total_text:total::text'),
    rest(cfg, 'payments', '*,amount_text:amount::text', { optional: true }),
  ])
  return {
    loadedAt: new Date().toISOString(),
    companies,
    settings,
    subscriptions,
    plans,
    members,
    profiles,
    users,
    clients: strip(clients, 'search_text'),
    products: strip(products, 'search_text', 'unit_price'),
    categories,
    quotations: strip(quotations, 'search_text', 'snapshot', 'total', 'subtotal', 'tax', 'items_total', 'global_discount'),
    payments: strip(payments, 'amount'),
  }
}

const MONEY = (cols) => cols.map((c) => `${c}_text:${c}::text`).join(',')

async function quotationDetail(cfg, id) {
  if (!UUID.test(id)) throw new VisorError(400, 'Cotización no válida.')
  const [q] = await rest(cfg, 'quotations', `*,${MONEY(['items_total', 'global_discount', 'subtotal', 'tax', 'total', 'tax_rate', 'global_discount_value'])}`, {
    order: '',
    filter: `&id=eq.${id}`,
  })
  if (!q) throw new VisorError(404, 'No encontramos esa cotización.')
  const [items, history] = await Promise.all([
    rest(cfg, 'quotation_items', `*,${MONEY(['quantity', 'unit_price', 'discount_value', 'line_gross', 'line_discount', 'line_total'])}`, {
      order: 'position.asc',
      filter: `&quotation_id=eq.${id}`,
    }),
    rest(cfg, 'quotation_status_history', '*', { order: 'changed_at.asc', filter: `&quotation_id=eq.${id}` }),
  ])
  const { snapshot: _s, search_text: _t, ...quotation } = q
  return { quotation, items, history }
}

// ───────────────────────── Servidor local ─────────────────────────

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
}

const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': type })
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body))
}

const server = createServer(async (req, res) => {
  // Solo desde esta computadora (evita que otra página web use el visor).
  if (!ALLOWED_HOSTS.has(req.headers.host ?? '')) return send(res, 403, { error: 'Acceso no permitido.' })
  if (req.method !== 'GET') return send(res, 405, { error: 'El visor es de solo lectura.' })
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`)

  try {
    const file = STATIC[url.pathname]
    if (file) return send(res, 200, await readFile(join(DIR, 'public', file[0])), file[1])

    if (url.pathname.startsWith('/api/')) {
      const cfg = config()
      if (url.pathname === '/api/status') {
        try {
          checkConfig(cfg)
          return send(res, 200, { ready: true, project: new URL(cfg.url).host })
        } catch (e) {
          return send(res, 200, { ready: false, message: e.message })
        }
      }
      checkConfig(cfg)
      if (url.pathname === '/api/data') return send(res, 200, await allData(cfg))
      if (url.pathname === '/api/quotation') return send(res, 200, await quotationDetail(cfg, url.searchParams.get('id') ?? ''))
    }
    return send(res, 404, { error: 'No encontrado.' })
  } catch (e) {
    const status = e instanceof VisorError ? e.status : 500
    if (!(e instanceof VisorError)) console.error('Error inesperado:', e?.message ?? e)
    return send(res, status, { error: e instanceof VisorError ? e.message : 'Ocurrió un error inesperado. Mira la ventana del visor.' })
  }
})

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`\nEl puerto ${PORT} ya está en uso. ¿El visor ya está abierto? Cierra la otra ventana o usa VISOR_PORT=4001.\n`)
  else console.error(e)
  process.exit(1)
})

server.listen(PORT, '127.0.0.1', () => {
  const link = `http://localhost:${PORT}`
  console.log(`\n  Visor de Cotiza (solo lectura) abierto en: ${link}\n  Para cerrarlo: Ctrl + C\n`)
  if (!process.argv.includes('--no-open') && process.platform === 'win32') exec(`start "" "${link}"`)
})
