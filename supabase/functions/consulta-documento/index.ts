/**
 * Cotiza — Edge Function `consulta-documento`
 *
 * Busca un DNI (RENIEC) o un RUC (SUNAT) en Decolecta y devuelve solo lo que el
 * formulario de clientes necesita. El token de Decolecta vive en los secretos de
 * Supabase (`DECOLECTA_TOKEN`): nunca llega al navegador.
 *
 * Solo responde a usuarios con sesión (cuentas por invitación), así nadie ajeno
 * consume las consultas del plan de Decolecta.
 *
 * Archivo autocontenido (sin imports) para poder pegarlo en el editor de
 * funciones del panel de Supabase. Las funciones puras se prueban en
 * tests/unit/document-lookup.test.ts.
 */

export type LookupResult =
  | { found: true; source: 'reniec'; documentNumber: string; name: string }
  | { found: true; source: 'sunat'; documentNumber: string; name: string; address: string; status: string; condition: string }
  | { found: false }

const RUC_WEIGHTS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]

/** Mismas reglas que src/lib/validation/peru.ts. */
export function documentKind(value: string): 'dni' | 'ruc' | null {
  if (/^\d{8}$/.test(value)) return 'dni'
  if (!/^\d{11}$/.test(value) || !['10', '15', '16', '17', '20'].includes(value.slice(0, 2))) return null
  const sum = value
    .slice(0, 10)
    .split('')
    .reduce((acc, ch, i) => acc + Number(ch) * (RUC_WEIGHTS[i] ?? 0), 0)
  const r = 11 - (sum % 11)
  return (r === 10 ? 0 : r === 11 ? 1 : r) === Number(value[10]) ? 'ruc' : null
}

const LOWER_WORDS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'da', 'van', 'von'])

/** "DELGADO DE LA CRUZ ROXANA" → "Delgado de la Cruz Roxana" (RENIEC devuelve mayúsculas). */
export function titleCase(value: string): string {
  return value
    .toLocaleLowerCase('es-PE')
    .split(/\s+/)
    .filter(Boolean)
    .map((w, i) => (i > 0 && LOWER_WORDS.has(w) ? w : w.charAt(0).toLocaleUpperCase('es-PE') + w.slice(1)))
    .join(' ')
}

const clean = (v: unknown): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')
const meaningful = (v: unknown): string => {
  const s = clean(v)
  return s === '-' || s === '--' ? '' : s
}

/** Respuesta de RENIEC → nombre en el orden habitual: nombres y apellidos. */
export function fromReniec(body: Record<string, unknown>, numero: string): LookupResult {
  const names = clean(body.first_name)
  const surnames = [clean(body.first_last_name), clean(body.second_last_name)].filter(Boolean).join(' ')
  const name = titleCase([names, surnames].filter(Boolean).join(' ') || clean(body.full_name))
  return name ? { found: true, source: 'reniec', documentNumber: numero, name } : { found: false }
}

/** Respuesta de SUNAT → razón social tal como figura, dirección completa, estado y condición. */
export function fromSunat(body: Record<string, unknown>, numero: string): LookupResult {
  const name = clean(body.razon_social)
  if (!name) return { found: false }
  const street = meaningful(body.direccion)
  const place = [body.distrito, body.provincia, body.departamento].map(meaningful).filter(Boolean)
  const address = street ? [street, ...place].join(', ') : ''
  return {
    found: true,
    source: 'sunat',
    documentNumber: numero,
    name,
    address: address.length > 160 ? address.slice(0, 160).trim() : address,
    status: meaningful(body.estado).toUpperCase(),
    condition: meaningful(body.condicion).toUpperCase(),
  }
}

// ───────────────────────── Verificación local de la sesión ─────────────────────────
// Supabase firma las sesiones con claves asimétricas (ES256/RS256) publicadas en
// /auth/v1/.well-known/jwks.json. Verificar la firma aquí evita una consulta extra
// a Supabase Auth en cada búsqueda. Las claves se guardan en memoria mientras la
// función siga "despierta". Si la firma es del tipo antiguo (HS256), se consulta a Auth.

type Jwk = JsonWebKey & { kid?: string; alg?: string }
const ALGS: Record<string, { import: EcKeyImportParams | RsaHashedImportParams; verify: EcdsaParams | AlgorithmIdentifier }> = {
  ES256: { import: { name: 'ECDSA', namedCurve: 'P-256' }, verify: { name: 'ECDSA', hash: 'SHA-256' } },
  RS256: { import: { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, verify: 'RSASSA-PKCS1-v1_5' },
}

const b64urlBytes = (s: string): Uint8Array<ArrayBuffer> => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

/**
 * Devuelve `true` si el token es una sesión vigente de un usuario, `false` si no lo es,
 * o `null` si no se puede verificar localmente (firma HS256 o clave desconocida).
 */
export async function verifySessionLocally(token: string, getKeys: (refresh: boolean) => Promise<Jwk[]>, nowSeconds = Date.now() / 1000): Promise<boolean | null> {
  const parts = token.split('.')
  if (parts.length !== 3) return false
  const [h, p, s] = parts as [string, string, string]
  let header: { alg?: string; kid?: string }
  let claims: { exp?: number; role?: string }
  try {
    header = JSON.parse(new TextDecoder().decode(b64urlBytes(h)))
    claims = JSON.parse(new TextDecoder().decode(b64urlBytes(p)))
  } catch {
    return false
  }
  const alg = header.alg ? ALGS[header.alg] : undefined
  if (!alg || !header.kid) return null
  let jwk = (await getKeys(false)).find((k) => k.kid === header.kid)
  if (!jwk) jwk = (await getKeys(true)).find((k) => k.kid === header.kid) // rotación de claves
  if (!jwk) return null
  const key = await crypto.subtle.importKey('jwk', jwk, alg.import, false, ['verify'])
  const valid = await crypto.subtle.verify(alg.verify, key, b64urlBytes(s), new TextEncoder().encode(`${h}.${p}`))
  return valid && claims.role === 'authenticated' && typeof claims.exp === 'number' && claims.exp > nowSeconds
}

// ───────────────────────────── Servidor (Deno) ─────────────────────────────

interface DenoLike {
  env: { get(key: string): string | undefined }
  serve(handler: (req: Request) => Response | Promise<Response>): unknown
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  // El navegador recuerda el permiso un día y no repite la consulta previa (preflight).
  'Access-Control-Max-Age': '86400',
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

let jwksCache: Jwk[] | null = null

async function handle(req: Request, deno: DenoLike): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' })

  const payload = (await req.json().catch(() => null)) as { numero?: unknown; warmup?: unknown } | null
  // "Despertar" la función al abrir el formulario: no consulta nada ni gasta búsquedas.
  if (payload?.warmup === true) return json(200, { ok: true })

  // 1. Solo usuarios con sesión.
  const supabaseUrl = deno.env.get('SUPABASE_URL')
  // La clave pública la inyecta Supabase; si no, usamos la que envía la propia app.
  const anonKey = deno.env.get('SUPABASE_ANON_KEY') || req.headers.get('apikey')
  const auth = req.headers.get('Authorization') ?? ''
  if (!supabaseUrl || !anonKey || !auth.startsWith('Bearer ')) return json(401, { error: 'unauthorized' })
  const getKeys = async (refresh: boolean): Promise<Jwk[]> => {
    if (jwksCache && !refresh) return jwksCache
    const res = await fetch(`${supabaseUrl}/auth/v1/.well-known/jwks.json`, { headers: { apikey: anonKey } })
    jwksCache = res.ok ? (((await res.json()) as { keys?: Jwk[] }).keys ?? []) : []
    return jwksCache
  }
  const local = await verifySessionLocally(auth.slice(7), getKeys).catch(() => null)
  if (local === false) return json(401, { error: 'unauthorized' })
  if (local === null) {
    const who = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: auth } })
    if (!who.ok) return json(401, { error: 'unauthorized' })
  }

  // 2. Documento válido.
  const numero = clean(payload?.numero)
  const kind = documentKind(numero)
  if (!kind) return json(400, { error: 'invalid_document' })

  // 3. Consulta a Decolecta.
  const token = deno.env.get('DECOLECTA_TOKEN')
  if (!token) return json(503, { error: 'lookup_not_configured' })
  const path = kind === 'dni' ? 'v1/reniec/dni' : 'v1/sunat/ruc'
  let res: Response
  try {
    res = await fetch(`https://api.decolecta.com/${path}?numero=${numero}`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    return json(502, { error: 'lookup_failed' })
  }
  if (res.status === 401 || res.status === 403) return json(503, { error: 'lookup_not_configured' })
  if (res.status === 429) return json(429, { error: 'lookup_quota' })
  if (res.status === 404 || res.status === 400 || res.status === 422) return json(200, { found: false })
  if (!res.ok) return json(502, { error: 'lookup_failed' })

  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
  return json(200, kind === 'dni' ? fromReniec(body, numero) : fromSunat(body, numero))
}

const deno = (globalThis as unknown as { Deno?: DenoLike }).Deno
if (deno) deno.serve((req) => handle(req, deno))
