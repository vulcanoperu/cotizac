/**
 * Supabase SIMULADO para las pruebas de punta a punta (Playwright).
 *
 * Intercepta las llamadas del navegador a http://127.0.0.1:54321 (URL ficticia
 * con la que se compila la app para las pruebas) y responde como lo harían
 * Supabase Auth, PostgREST y Storage, con datos de prueba en memoria.
 *
 * Importante: NO valida la seguridad (RLS, privilegios) ni las reglas de la
 * base de datos; eso se prueba contra PostgreSQL real en tests/db/. Aquí solo
 * se verifica que las pantallas funcionen de punta a punta.
 */
import type { Page, Route } from '@playwright/test'
import { calculateTotals } from '../../src/lib/currency/money'
import { documentKind, fromReniec, fromSunat } from '../../supabase/functions/consulta-documento/index'
import type { AdminAccount, AdminAccountDetail } from '../../src/types/domain'

export const FAKE_SUPABASE_URL = 'http://127.0.0.1:54321'

type Row = Record<string, unknown>

export interface FakeUser {
  id: string
  email: string
  password: string
  fullName: string
  onboarded: boolean
}

let seq = 0
const uuid = () => {
  seq += 1
  const hex = (seq + Date.now()).toString(16).padStart(12, '0').slice(-12)
  return `00000000-0000-4000-8000-${hex}`
}
const now = () => new Date().toISOString()
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())
const addDays = (d: string, n: number) => {
  const t = new Date(`${d}T12:00:00Z`)
  t.setUTCDate(t.getUTCDate() + n)
  return t.toISOString().slice(0, 10)
}
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

const b64url = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')

/** Token con forma de JWT (sin firma real): solo existe dentro de esta simulación. */
function fakeToken(user: FakeUser) {
  const exp = Math.floor(Date.now() / 1000) + 3600 * 24
  return `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: user.id, email: user.email, role: 'authenticated', aud: 'authenticated', exp })}.e2e`
}

function authUser(user: FakeUser) {
  return {
    id: user.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: user.email,
    email_confirmed_at: now(),
    app_metadata: { provider: 'email' },
    user_metadata: { full_name: user.fullName },
    identities: [],
    created_at: now(),
    updated_at: now(),
  }
}

export function sessionFor(user: FakeUser) {
  const expiresIn = 3600 * 24
  return {
    access_token: fakeToken(user),
    token_type: 'bearer',
    expires_in: expiresIn,
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
    refresh_token: `refresh-${user.id}`,
    user: authUser(user),
  }
}

// ───────────────────────── Datos de prueba ─────────────────────────

export const ROSA: FakeUser = { id: '00000000-0000-4000-8000-0000000000a1', email: 'rosa@intigrafica.pe', password: 'clave-segura-1', fullName: 'Rosa Huamán', onboarded: true }

function client(name: string, kind: 'person' | 'company', document_number: string, extra: Row = {}): Row {
  return { id: uuid(), kind, name, document_number, phone: '987654321', email: '', address: 'Lima', contact_name: '', notes: '', archived_at: null, created_at: now(), updated_at: now(), ...extra }
}

function product(name: string, kind: 'product' | 'service', unit: string, unit_price: string, category: string): Row {
  return { id: uuid(), kind, name, code: '', description: '', unit, unit_price, currency: 'PEN', category_id: null, category, archived_at: null, created_at: now(), updated_at: now() }
}

/** Ruta legible de una categoría, como `private.category_path`. */
function categoryPath(db: FakeDb, id: unknown): string {
  const c = db.categories.find((x) => x.id === id)
  if (!c) return ''
  const parent = db.categories.find((x) => x.id === c.parent_id)
  return parent ? `${parent.name} › ${c.name}` : String(c.name)
}

function refreshProductPaths(db: FakeDb) {
  for (const p of db.products) {
    if (p.category_id && !db.categories.some((c) => c.id === p.category_id)) p.category_id = null
    p.category = categoryPath(db, p.category_id)
  }
}

export interface FakeDb {
  users: FakeUser[]
  /** Correos con invitación (plan especial). */
  invited: string[]
  /** Interruptor "solo con invitación" (private.signup_config.invite_only). Por defecto, registro abierto (D-30). */
  inviteOnly: boolean
  profiles: Record<string, { full_name: string; onboarded_at: string | null }>
  companyId: string
  company: Row
  settings: Row
  plans: Row[]
  subscription: Row
  clients: Row[]
  products: Row[]
  /** product_categories (dos niveles) */
  categories: Row[]
  quotations: Row[]
  nextNumber: number
  /** Número inicial elegido en Configuración (piso de la numeración) */
  startNumber: number
  logos: Map<string, { body: Buffer; type: string }>
  /** Respuestas simuladas de Decolecta (RENIEC/SUNAT) por número. `null` = búsqueda no activada. */
  registry: Record<string, Row> | null
  /** Llamadas a la función de búsqueda ('warmup' o el número consultado). */
  functionCalls: string[]
  /** Usuarios con profiles.is_platform_admin (D-32). */
  admins: string[]
  /** Cuentas que ve el panel de administración (admin_* RPC). */
  accounts: AdminAccountDetail[]
}

/** Documentos ficticios para la búsqueda automática (formato de Decolecta). */
export const REGISTRY = {
  dni: { numero: '45871236', body: { first_name: 'MARIA ELENA', first_last_name: 'QUISPE', second_last_name: 'DE LA CRUZ', full_name: 'QUISPE DE LA CRUZ MARIA ELENA' } },
  ruc: {
    numero: '20601030013',
    body: { razon_social: 'CONSTRUCTORA LOS ANDES S.A.C.', estado: 'ACTIVO', condicion: 'HABIDO', direccion: 'AV. LOS INCAS NRO 120 ', distrito: 'WANCHAQ', provincia: 'CUSCO', departamento: 'CUSCO' },
  },
}

export function createFakeDb(opts: { user?: FakeUser; empty?: boolean } = {}): FakeDb {
  const user = { ...(opts.user ?? ROSA) }
  const companyId = '00000000-0000-4000-8000-0000000000c1'
  const db: FakeDb = {
    users: [user],
    invited: ['nuevo@correo.com'],
    inviteOnly: false,
    profiles: { [user.id]: { full_name: user.fullName, onboarded_at: user.onboarded ? now() : null } },
    companyId,
    company: {
      id: companyId,
      trade_name: opts.empty ? '' : 'Inti Gráfica',
      legal_name: '',
      ruc: '',
      address: '',
      phone: '',
      email: '',
      bank_info: '',
      logo_path: null,
      brand_color: 'violet',
    },
    settings: {
      company_id: companyId,
      default_currency: 'PEN',
      tax_rate: '18.00',
      tax_mode: 'excluded',
      number_prefix: 'COT-',
      validity_days: 15,
      default_terms: 'Precios válidos durante la vigencia indicada.',
      payment_method: '',
      default_notes: '',
    },
    plans: [
      { code: 'basic', name: 'Básico', monthly_price: '10.00', yearly_price: '100.00', max_users: 1, max_clients: 50, max_products: 50, max_quotes_per_month: 50, features: { pdfBranding: true, whatsapp: true, bulkExport: false, permissions: false }, is_available: true, sort_order: 1 },
      { code: 'pro', name: 'Profesional', monthly_price: '20.00', yearly_price: '200.00', max_users: 5, max_clients: 200, max_products: 200, max_quotes_per_month: 200, features: { pdfBranding: true, whatsapp: true, bulkExport: true, permissions: false }, is_available: false, sort_order: 2 },
      { code: 'business', name: 'Empresarial', monthly_price: '50.00', yearly_price: '500.00', max_users: 10, max_clients: 1000, max_products: 1000, max_quotes_per_month: 1000, features: { pdfBranding: true, whatsapp: true, bulkExport: true, permissions: true }, is_available: false, sort_order: 3 },
    ],
    subscription: { planId: 'basic', status: 'trial', startedAt: now(), expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString() },
    clients: [],
    products: [],
    categories: [],
    quotations: [],
    nextNumber: 1,
    startNumber: 1,
    logos: new Map(),
    registry: { [REGISTRY.dni.numero]: REGISTRY.dni.body, [REGISTRY.ruc.numero]: REGISTRY.ruc.body },
    functionCalls: [],
    admins: [],
    accounts: [],
  }
  if (!opts.empty) {
    db.clients.push(
      client('Lucía Flores Paredes', 'person', '45678912'),
      client('Carlos Mendoza Rojas', 'person', '41234567'),
      client('Constructora Andina S.A.C.', 'company', '20601234561', { contact_name: 'Jorge Ramos' }),
    )
    db.products.push(
      product('Diseño de logotipo', 'service', 'servicio', '350.0000', 'Diseño'),
      product('Hora de diseño gráfico', 'service', 'hora', '60.0000', 'Diseño'),
      product('Banner de lona 2×1 m', 'product', 'unidad', '85.5000', 'Impresión'),
    )
  }
  // Igual que la migración: las categorías de texto se vuelven categorías reales.
  for (const name of [...new Set(db.products.map((p) => String(p.category)).filter(Boolean))]) {
    const cat = { id: uuid(), company_id: companyId, parent_id: null, name, created_at: now(), updated_at: now() }
    db.categories.push(cat)
    for (const p of db.products) if (p.category === name) p.category_id = cat.id
  }
  for (const r of [...db.clients, ...db.products]) r.company_id = companyId
  return db
}

// ───────────────────────── Cotizaciones (mismas reglas que la base de datos) ─────────────────────────

export interface DraftInput {
  quotationId: string | null
  clientId: string | null
  manualClient?: { name: string; documentNumber: string; phone: string; email: string; address: string } | null
  currency: string
  taxMode: 'excluded' | 'included' | 'none'
  taxRate: string
  lines: { productId: string | null; name: string; description: string; unit: string; quantity: string; unitPrice: string; discountType: 'percent' | 'amount'; discountValue: string }[]
  globalDiscountType: 'percent' | 'amount'
  globalDiscountValue: string
  issueDate: string
  validUntil: string
  terms: string
  paymentMethod: string
  notes: string
}

class RpcError extends Error {
  constructor(code: string, readonly details = '') {
    super(code)
  }
}

function upsertDraft(db: FakeDb, d: DraftInput, allowIssued = false): Row {
  const mc = d.manualClient
  const c = mc ? null : db.clients.find((x) => x.id === d.clientId)
  if (mc ? !mc.name.trim() : !c) throw new RpcError('invalid_client')
  if (d.validUntil < d.issueDate) throw new RpcError('invalid_dates')
  const lines = d.lines.filter((l) => l.name.trim() !== '')
  const t = calculateTotals({ lines, globalDiscountType: d.globalDiscountType, globalDiscountValue: d.globalDiscountValue, taxMode: d.taxMode, taxRate: d.taxRate })
  let q = d.quotationId ? db.quotations.find((x) => x.id === d.quotationId) : undefined
  if (d.quotationId && !q) throw new RpcError('not_found')
  if (q && q.status !== 'draft' && !allowIssued) throw new RpcError('already_issued')
  if (q?.archived_at) throw new RpcError('archived')
  const fields: Row = {
    client_id: c?.id ?? null,
    client_data: mc ? { kind: mc.documentNumber.length === 11 ? 'company' : 'person', ...mc, name: mc.name.trim(), contactName: '' } : null,
    client_name: mc ? mc.name.trim() : c!.name,
    currency: d.currency,
    tax_mode: d.taxMode,
    tax_rate: d.taxRate || '0',
    global_discount_type: d.globalDiscountType,
    global_discount_value: d.globalDiscountValue || '0',
    items_total: t.itemsTotal,
    global_discount: t.globalDiscount,
    subtotal: t.subtotal,
    tax: t.tax,
    total: t.total,
    issue_date: d.issueDate,
    valid_until: d.validUntil,
    terms: d.terms,
    payment_method: d.paymentMethod,
    notes: d.notes,
    updated_at: now(),
    quotation_items: lines.map((l, i) => ({
      id: uuid(),
      position: i + 1,
      // Igual que la base de datos: un producto que ya no existe deja la línea sin vínculo.
      product_id: db.products.some((p) => p.id === l.productId) ? l.productId : null,
      name: l.name.trim(),
      description: l.description,
      unit: l.unit,
      quantity: l.quantity || '0',
      unit_price: l.unitPrice || '0',
      discount_type: l.discountType,
      discount_value: l.discountValue || '0',
      line_gross: t.lines[i]!.gross,
      line_discount: t.lines[i]!.discount,
      line_total: t.lines[i]!.total,
    })),
  }
  if (q) {
    Object.assign(q, fields)
  } else {
    q = {
      id: uuid(),
      company_id: db.companyId,
      number: null,
      number_seq: null,
      status: 'draft',
      snapshot: null,
      issued_at: null,
      created_at: now(),
      duplicated_from: null,
      archived_at: null,
      quotation_status_history: [{ status: 'draft', changed_at: now() }],
      ...fields,
    }
    db.quotations.push(q)
  }
  return q
}

/** Emite como la RPC `issue_quotation` (también sirve para preparar datos en las pruebas). */
export function issue(db: FakeDb, d: DraftInput): string {
  const q = upsertDraft(db, d)
  if ((q.quotation_items as unknown[]).length === 0) throw new RpcError('empty_quotation')
  const seq = db.nextNumber++
  q.number = formatNumber(db, seq)
  q.number_seq = seq
  q.status = 'issued'
  q.issued_at = now()
  q.snapshot = snapshot(db, q)
  ;(q.quotation_status_history as Row[]).push({ status: 'issued', changed_at: now() })
  return q.id as string
}

const formatNumber = (db: FakeDb, seq: number) => `${db.settings.number_prefix}${String(seq).padStart(4, '0')}`

function snapshot(db: FakeDb, q: Row): Row {
  const c = db.clients.find((x) => x.id === q.client_id)
  const co = db.company
  return {
    templateVersion: 1,
    issuer: { tradeName: co.trade_name, legalName: co.legal_name, ruc: co.ruc, address: co.address, phone: co.phone, email: co.email, logoPath: co.logo_path, bankInfo: co.bank_info, brandColor: co.brand_color },
    client: c ? { kind: c.kind, name: c.name, documentNumber: c.document_number, phone: c.phone, email: c.email, address: c.address, contactName: c.contact_name } : q.client_data,
  }
}

/** Igual que `private.quotation_is_deletable`: borrador o emitida que nunca se envió. */
function deletable(q: Row): boolean {
  const shared = (q.quotation_status_history as Row[]).some((h) => ['sent', 'accepted', 'rejected', 'expired'].includes(String(h.status)))
  return q.status === 'draft' || (q.status === 'issued' && !shared)
}

function numbering(db: FakeDb) {
  return { nextNumber: db.nextNumber, startNumber: db.startNumber, minNumber: Math.max(0, ...db.quotations.map((x) => Number(x.number_seq ?? 0))) + 1 }
}

function rpc(db: FakeDb, fn: string, args: Row, userId: string): unknown {
  if (fn.startsWith('admin_')) return adminRpc(db, fn, args, userId)
  switch (fn) {
    case 'get_home_counts':
      return {
        clients: db.clients.filter((c) => !c.archived_at).length,
        products: db.products.filter((p) => !p.archived_at).length,
        quotations: db.quotations.filter((q) => !q.archived_at).length,
      }
    case 'get_plan_usage':
      return {
        planCode: 'basic',
        subscription: db.subscription,
        clients: db.clients.filter((c) => !c.archived_at).length,
        products: db.products.filter((p) => !p.archived_at).length,
        quotesThisMonth: db.quotations.filter((q) => q.issued_at).length,
        users: 1,
      }
    case 'save_quotation_draft':
      return upsertDraft(db, args.p_draft as DraftInput).id
    case 'issue_quotation':
      return issue(db, args.p_draft as DraftInput)
    case 'change_quotation_status': {
      const q = db.quotations.find((x) => x.id === args.p_id)
      if (!q) throw new RpcError('not_found')
      if (q.status === 'draft') throw new RpcError('invalid_status')
      if (q.status !== args.p_status) {
        if (q.archived_at) throw new RpcError('archived')
        q.status = args.p_status
        ;(q.quotation_status_history as Row[]).push({ status: args.p_status, changed_at: now() })
      }
      return null
    }
    case 'duplicate_quotation': {
      const src = db.quotations.find((x) => x.id === args.p_id)
      if (!src) throw new RpcError('not_found')
      const copy: Row = {
        ...structuredClone(src),
        id: uuid(),
        number: null,
        number_seq: null,
        status: 'draft',
        snapshot: null,
        issued_at: null,
        issue_date: today(),
        valid_until: addDays(today(), Number(db.settings.validity_days)),
        duplicated_from: src.id,
        archived_at: null,
        created_at: now(),
        quotation_status_history: [{ status: 'draft', changed_at: now() }],
      }
      db.quotations.push(copy)
      return copy.id
    }
    case 'update_issued_quotation': {
      const q = db.quotations.find((x) => x.id === args.p_id)
      if (!q) throw new RpcError('not_found')
      if (q.status === 'draft') throw new RpcError('not_issued')
      if (q.archived_at) throw new RpcError('archived')
      const lines = (args.p_draft as DraftInput).lines.filter((l) => l.name.trim() !== '')
      if (lines.length === 0) throw new RpcError('empty_quotation')
      upsertDraft(db, { ...(args.p_draft as DraftInput), quotationId: q.id as string }, true)
      q.status = 'issued'
      q.snapshot = snapshot(db, q)
      ;(q.quotation_status_history as Row[]).push({ status: 'edited', changed_at: now() })
      return q.id
    }
    case 'delete_quotation': {
      const q = db.quotations.find((x) => x.id === args.p_id)
      if (!q) throw new RpcError('not_found')
      if (!deletable(q)) throw new RpcError('not_deletable')
      db.quotations = db.quotations.filter((x) => x.id !== q.id)
      for (const x of db.quotations) if (x.duplicated_from === q.id) x.duplicated_from = null
      // Igual que la base de datos: la próxima usa el número siguiente al más alto que quede.
      if (q.number_seq) db.nextNumber = Math.max(Math.max(0, ...db.quotations.map((x) => Number(x.number_seq ?? 0))) + 1, db.startNumber)
      return { deletedNumber: q.number, nextNumber: formatNumber(db, db.nextNumber) }
    }
    case 'get_quotation_numbering':
      return numbering(db)
    case 'set_quotation_start_number': {
      const n = Number(args.p_number)
      if (!Number.isInteger(n) || n < 1 || n > 999999) throw new RpcError('invalid_start_number')
      const min = numbering(db).minNumber
      if (n < min) throw new RpcError('start_number_too_low', String(min))
      db.nextNumber = n
      db.startNumber = n
      return numbering(db)
    }
    case 'set_quotation_archived': {
      const q = db.quotations.find((x) => x.id === args.p_id)
      if (!q) throw new RpcError('not_found')
      if (args.p_archived) {
        if (q.archived_at) return null
        if (deletable(q)) throw new RpcError('not_archivable')
        q.archived_at = now()
      } else q.archived_at = null
      return null
    }
    case 'delete_client': {
      if (!db.clients.some((c) => c.id === args.p_id)) throw new RpcError('not_found')
      if (db.quotations.some((q) => q.client_id === args.p_id)) throw new RpcError('in_use')
      db.clients = db.clients.filter((c) => c.id !== args.p_id)
      return null
    }
    case 'delete_product': {
      if (!db.products.some((p) => p.id === args.p_id)) throw new RpcError('not_found')
      if (db.quotations.some((q) => (q.quotation_items as Row[]).some((i) => i.product_id === args.p_id))) throw new RpcError('in_use')
      db.products = db.products.filter((p) => p.id !== args.p_id)
      return null
    }
    case 'delete_quotation_draft': {
      const q = db.quotations.find((x) => x.id === args.p_id)
      if (q && q.status !== 'draft') throw new RpcError('already_issued')
      db.quotations = db.quotations.filter((x) => x.id !== args.p_id)
      return null
    }
    default:
      throw new RpcError('unknown_function')
  }
}

// ───────────────────────── Administración (mismas reglas que la migración admin_panel) ─────────────────────────

const DAY = 86_400_000

/** Una cuenta de ejemplo para el panel de administración. */
export function adminAccount(over: Partial<AdminAccountDetail> = {}): AdminAccountDetail {
  const created = new Date(Date.now() - 10 * DAY).toISOString()
  return {
    companyId: uuid(),
    tradeName: 'Ferretería El Sol',
    legalName: '',
    ruc: '20512345678',
    phone: '987654321',
    companyEmail: '',
    ownerName: 'Pedro Quispe',
    ownerEmail: 'pedro@correo.com',
    onboarded: true,
    createdAt: created,
    lastSignInAt: created,
    planCode: 'basic',
    planName: 'Básico',
    status: 'trial',
    periodStart: created,
    periodEnd: new Date(Date.now() + 20 * DAY).toISOString(),
    clients: 4,
    products: 6,
    quotations: 3,
    quotesThisMonth: 2,
    members: [{ name: over.ownerName ?? 'Pedro Quispe', email: over.ownerEmail ?? 'pedro@correo.com', role: 'owner' }],
    payments: [],
    activity: [],
    ...over,
  }
}

function effectiveStatus(a: AdminAccountDetail): AdminAccountDetail['status'] {
  if ((a.status === 'trial' || a.status === 'active') && new Date(a.periodEnd).getTime() <= Date.now()) return 'expired'
  return a.status
}

function adminRow(a: AdminAccountDetail, detail: boolean): AdminAccount | AdminAccountDetail {
  const row = { ...a, status: effectiveStatus(a) }
  if (detail) return row
  const { members: _m, payments: _p, activity: _a, ...summary } = row
  return summary
}

function addMonths(iso: string, months: number) {
  const d = new Date(iso)
  d.setMonth(d.getMonth() + months)
  return d.toISOString()
}

function adminRpc(db: FakeDb, fn: string, args: Row, userId: string): unknown {
  if (!db.admins.includes(userId)) throw new RpcError('not_admin')
  const adminName = db.profiles[userId]?.full_name ?? ''
  const find = () => {
    const a = db.accounts.find((x) => x.companyId === args.p_company_id)
    if (!a) throw new RpcError('not_found')
    return a
  }
  const log = (a: AdminAccountDetail, action: AdminAccountDetail['activity'][number]['action'], details: AdminAccountDetail['activity'][number]['details']) =>
    a.activity.unshift({ id: uuid(), action, details, createdAt: now(), adminName })
  switch (fn) {
    case 'admin_stats': {
      const st = db.accounts.map(effectiveStatus)
      const month = new Date().toISOString().slice(0, 7)
      const revenue = db.accounts
        .flatMap((a) => a.payments)
        .filter((p) => p.createdAt.slice(0, 7) === month)
        .reduce((sum, p) => sum + Math.round(Number(p.amount) * 100), 0)
      return {
        accounts: db.accounts.length,
        trial: st.filter((x) => x === 'trial').length,
        active: st.filter((x) => x === 'active').length,
        expired: st.filter((x) => x === 'expired').length,
        suspended: st.filter((x) => x === 'suspended').length,
        newThisWeek: db.accounts.filter((a) => Date.now() - new Date(a.createdAt).getTime() < 7 * DAY).length,
        revenueThisMonth: (revenue / 100).toFixed(2),
      }
    }
    case 'admin_list_accounts': {
      const q = normalize(String(args.p_search ?? '').trim())
      const status = String(args.p_status ?? 'all')
      const size = Number(args.p_page_size ?? 20)
      const pageNo = Math.max(1, Number(args.p_page ?? 1))
      const rows = db.accounts
        .filter((a) => !q || normalize(`${a.tradeName} ${a.legalName} ${a.ruc} ${a.ownerName} ${a.ownerEmail}`).includes(q))
        .filter((a) => status === 'all' || effectiveStatus(a) === status)
        .sort((x, y) => y.createdAt.localeCompare(x.createdAt))
      return { rows: rows.slice((pageNo - 1) * size, pageNo * size).map((a) => adminRow(a, false)), total: rows.length, page: pageNo, pageSize: size }
    }
    case 'admin_get_account':
      return adminRow(find(), true)
    case 'admin_grant_plan': {
      const months = Number(args.p_months)
      if (!Number.isInteger(months) || months < 1 || months > 36) throw new RpcError('invalid_months')
      const plan = db.plans.find((p) => p.code === args.p_plan_code)
      if (!plan) throw new RpcError('invalid_plan')
      if (!['yape', 'plin', 'transfer', 'cash', 'other'].includes(String(args.p_method))) throw new RpcError('invalid_method')
      const a = find()
      const extend = a.status === 'active' && new Date(a.periodEnd).getTime() > Date.now()
      const start = extend ? a.periodEnd : now()
      const end = addMonths(start, months)
      const amount = Number(args.p_amount || 0).toFixed(2)
      Object.assign(a, { planCode: plan.code, planName: plan.name, status: 'active', periodStart: extend ? a.periodStart : start, periodEnd: end })
      a.payments.unshift({
        id: uuid(),
        planCode: plan.code as AdminAccount['planCode'],
        months,
        amount,
        currency: 'PEN',
        method: args.p_method as AdminAccountDetail['payments'][number]['method'],
        reference: String(args.p_reference ?? ''),
        note: String(args.p_note ?? ''),
        periodEnd: end,
        createdAt: now(),
        recordedBy: adminName,
      })
      log(a, 'grant_plan', { planCode: plan.code as AdminAccount['planCode'], months, amount, method: args.p_method as AdminAccountDetail['payments'][number]['method'], periodEnd: end, note: String(args.p_note ?? '') || undefined })
      return adminRow(a, true)
    }
    case 'admin_add_days': {
      const days = Number(args.p_days)
      if (!Number.isInteger(days) || days < 1 || days > 366) throw new RpcError('invalid_days')
      const a = find()
      if (a.status === 'suspended') throw new RpcError('account_suspended')
      const base = new Date(a.periodEnd).getTime() > Date.now() ? new Date(a.periodEnd).getTime() : Date.now()
      a.periodEnd = new Date(base + days * DAY).toISOString()
      if (a.status === 'expired' || a.status === 'cancelled') a.status = 'trial'
      log(a, 'add_days', { days, periodEnd: a.periodEnd, note: String(args.p_note ?? '') || undefined })
      return adminRow(a, true)
    }
    case 'admin_set_suspended': {
      const a = find()
      const suspend = args.p_suspended === true
      if (suspend && a.status !== 'suspended') {
        ;(a as AdminAccountDetail & { before?: AdminAccountDetail['status'] }).before = a.status
        a.status = 'suspended'
        log(a, 'suspend', { note: String(args.p_note ?? '') || undefined })
      } else if (!suspend && a.status === 'suspended') {
        a.status = (a as AdminAccountDetail & { before?: AdminAccountDetail['status'] }).before ?? 'trial'
        log(a, 'reactivate', { note: String(args.p_note ?? '') || undefined })
      }
      return adminRow(a, true)
    }
    default:
      throw new RpcError('unknown_function')
  }
}

// ───────────────────────── PostgREST mínimo ─────────────────────────

function tableRows(db: FakeDb, table: string, userId: string | null): Row[] {
  switch (table) {
    case 'profiles':
      return Object.entries(db.profiles).map(([id, p]) => ({ id, ...p, is_platform_admin: db.admins.includes(id) }))
    case 'company_members':
      return userId ? [{ company_id: db.companyId, user_id: userId, created_at: now() }] : []
    case 'companies':
      return [db.company]
    case 'company_settings':
      return [db.settings]
    case 'plans':
      return db.plans
    case 'clients':
      return db.clients.map((c) => ({ ...c, search_text: normalize(`${c.name} ${c.document_number} ${c.phone} ${c.contact_name}`) }))
    case 'products':
      return db.products.map((p) => ({ ...p, search_text: normalize(`${p.name} ${p.code} ${p.category}`) }))
    case 'product_categories':
      return db.categories
    case 'quotation_items':
      return db.quotations.flatMap((q) => (q.quotation_items as Row[]).map((i) => ({ ...i, quotation_id: q.id, company_id: q.company_id })))
    case 'quotations':
      return db.quotations.map((q) => ({ ...q, search_text: normalize(`${q.client_name} ${q.number ?? 'borrador'}`) }))
    default:
      return []
  }
}

/** Nombre repetido entre hermanas (sin mayúsculas ni tildes) → error 23505 de PostgreSQL. */
function categoryConflict(db: FakeDb, row: Row, exceptId?: unknown): Row | null {
  const key = normalize(String(row.name ?? '').trim())
  const clash = db.categories.some((c) => c.id !== exceptId && (c.parent_id ?? null) === (row.parent_id ?? null) && normalize(String(c.name)) === key)
  return clash ? { code: '23505', message: 'duplicate key value violates unique constraint "product_categories_unique_name"', details: null, hint: null } : null
}

function source(db: FakeDb, table: string): Row[] | null {
  if (table === 'clients') return db.clients
  if (table === 'products') return db.products
  if (table === 'product_categories') return db.categories
  return null
}

function matches(row: Row, key: string, expr: string): boolean {
  const v = row[key]
  const [op, ...rest] = expr.split('.')
  const val = rest.join('.')
  switch (op) {
    case 'eq':
      return String(v) === val
    case 'neq':
      return String(v) !== val
    case 'is':
      return val === 'null' ? v === null || v === undefined : String(v) === val
    case 'not':
      return !matches(row, key, val)
    case 'gte':
      return String(v) >= val
    case 'gt':
      return v !== null && v !== undefined && Number(v) > Number(val)
    case 'lt':
      return String(v) < val
    case 'in': {
      const list = val.replace(/^\(|\)$/g, '').split(',').map((x) => x.replace(/^"|"$/g, ''))
      return list.includes(String(v))
    }
    case 'ilike': {
      const re = new RegExp(`^${val.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/[%*]/g, '.*')}$`, 'i')
      return re.test(String(v ?? ''))
    }
    default:
      return true
  }
}

const RESERVED = new Set(['select', 'order', 'offset', 'limit', 'columns', 'on_conflict'])

function filterRows(rows: Row[], params: URLSearchParams): Row[] {
  let out = rows
  for (const [key, expr] of params) {
    if (RESERVED.has(key)) continue
    out = out.filter((r) => matches(r, key, expr))
  }
  const order = params.get('order')
  if (order) {
    const keys = order.split(',').map((o) => {
      const [col, dir] = o.split('.')
      return { col: col!, desc: dir === 'desc' }
    })
    out = [...out].sort((a, b) => {
      for (const { col, desc } of keys) {
        const c = String(a[col] ?? '').localeCompare(String(b[col] ?? ''), 'es')
        if (c) return desc ? -c : c
      }
      return 0
    })
  }
  return out
}

/** Quita columnas auxiliares (la simulación ya guarda los importes como texto). */
function project(row: Row): Row {
  const out = { ...row }
  delete out.search_text
  return out
}

function json(route: Route, status: number, body: unknown, headers: Record<string, string> = {}) {
  return route.fulfill({
    status,
    headers: {
      'content-type': 'application/json',
      'access-control-allow-origin': '*',
      'access-control-expose-headers': 'Content-Range, X-Supabase-Api-Version',
      ...headers,
    },
    body: body === undefined ? '' : JSON.stringify(body),
  })
}

function userFromRequest(db: FakeDb, auth: string | undefined): FakeUser | null {
  const token = auth?.replace(/^Bearer /i, '') ?? ''
  const payload = token.split('.')[1]
  if (!payload) return null
  try {
    const { sub } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sub?: string }
    return db.users.find((u) => u.id === sub) ?? null
  } catch {
    return null
  }
}

/** Conecta la simulación a la página. Devuelve la base en memoria para inspeccionarla en la prueba. */
export async function installFakeSupabase(page: Page, db: FakeDb = createFakeDb()): Promise<FakeDb> {
  await page.route(`${FAKE_SUPABASE_URL}/**`, async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'Content-Range' },
      })
    }
    const url = new URL(req.url())
    const path = url.pathname
    const body = (() => {
      try {
        return (req.postDataJSON() ?? {}) as Row
      } catch {
        return {}
      }
    })()
    const user = userFromRequest(db, req.headers()['authorization'])

    // ── Auth ──
    if (path === '/auth/v1/token') {
      const u = db.users.find((x) => x.email === String(body.email).toLowerCase())
      if (!u || u.password !== body.password) return json(route, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
      return json(route, 200, sessionFor(u))
    }
    if (path === '/auth/v1/signup') {
      const email = String(body.email).toLowerCase()
      if (db.inviteOnly && !db.invited.includes(email)) return json(route, 500, { code: 500, error_code: 'unexpected_failure', msg: 'Database error saving new user' })
      const meta = (body.data ?? {}) as { full_name?: string }
      const u: FakeUser = { id: uuid(), email, password: String(body.password), fullName: meta.full_name ?? '', onboarded: false }
      db.users.push(u)
      db.profiles[u.id] = { full_name: u.fullName, onboarded_at: null }
      db.invited = db.invited.filter((e) => e !== email)
      return json(route, 200, { ...authUser(u), email_confirmed_at: null, confirmation_sent_at: now() })
    }
    if (path === '/auth/v1/resend' || path === '/auth/v1/recover') return json(route, 200, {})
    if (path === '/auth/v1/logout') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } })
    if (path === '/auth/v1/user') {
      if (!user) return json(route, 401, { code: 401, error_code: 'bad_jwt', msg: 'invalid JWT' })
      if (req.method() === 'PUT' && body.password) user.password = String(body.password)
      return json(route, 200, authUser(user))
    }

    // ── Storage ──
    if (path.startsWith('/storage/v1/object/logos/')) {
      const key = decodeURIComponent(path.replace('/storage/v1/object/logos/', ''))
      if (req.method() === 'POST') {
        db.logos.set(key, { body: req.postDataBuffer() ?? Buffer.alloc(0), type: req.headers()['content-type'] ?? 'image/png' })
        return json(route, 200, { Key: `logos/${key}` })
      }
      const file = db.logos.get(key)
      if (!file) return json(route, 400, { statusCode: '404', error: 'not_found', message: 'Object not found' })
      return route.fulfill({ status: 200, headers: { 'content-type': file.type, 'access-control-allow-origin': '*' }, body: file.body })
    }

    // ── Edge Function consulta-documento (usa las mismas funciones de conversión que la real) ──
    if (path === '/functions/v1/consulta-documento') {
      db.functionCalls.push(body.warmup === true ? 'warmup' : String(body.numero ?? ''))
      if (body.warmup === true) return json(route, 200, { ok: true })
      if (!user) return json(route, 401, { error: 'unauthorized' })
      const numero = String(body.numero ?? '')
      const kind = documentKind(numero)
      if (!kind) return json(route, 400, { error: 'invalid_document' })
      if (!db.registry) return json(route, 503, { error: 'lookup_not_configured' })
      const raw = db.registry[numero]
      if (!raw) return json(route, 200, { found: false })
      return json(route, 200, kind === 'dni' ? fromReniec(raw, numero) : fromSunat(raw, numero))
    }

    // ── REST ──
    if (!path.startsWith('/rest/v1/')) return json(route, 404, { message: 'not found' })
    if (!user) return json(route, 401, { code: '42501', message: 'permission denied' })
    const table = path.replace('/rest/v1/', '')

    if (table.startsWith('rpc/')) {
      try {
        const result = rpc(db, table.slice(4), body, user.id)
        return json(route, 200, result ?? null)
      } catch (e) {
        const err = e as RpcError
        return json(route, 400, { code: 'P0001', message: err.message, details: err.details ?? null, hint: null })
      }
    }

    const objectWanted = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
    const respond = (rows: Row[], total?: number) => {
      const projected = rows.map(project)
      if (objectWanted) {
        if (projected.length !== 1) return json(route, 406, { code: 'PGRST116', details: `The result contains ${projected.length} rows`, message: 'JSON object requested, multiple (or no) rows returned' })
        return json(route, 200, projected[0])
      }
      const headers: Record<string, string> = {}
      if (total !== undefined) headers['content-range'] = projected.length ? `0-${projected.length - 1}/${total}` : `*/${total}`
      return json(route, 200, projected, headers)
    }

    if (req.method() === 'GET') {
      const rows = filterRows(tableRows(db, table, user.id), url.searchParams)
      const offset = Number(url.searchParams.get('offset') ?? 0)
      const limit = Number(url.searchParams.get('limit') ?? rows.length)
      const page = rows.slice(offset, offset + limit)
      const wantsCount = (req.headers()['prefer'] ?? '').includes('count=exact')
      return respond(page, wantsCount ? rows.length : undefined)
    }

    if (req.method() === 'POST') {
      const list = source(db, table)
      if (!list) return json(route, 403, { code: '42501', message: 'permission denied' })
      if (table === 'product_categories') {
        const dup = categoryConflict(db, body)
        if (dup) return json(route, 409, dup)
        const row: Row = { id: uuid(), parent_id: null, created_at: now(), updated_at: now(), ...body, name: String(body.name).trim() }
        list.push(row)
        return respond([row])
      }
      const row: Row = { id: uuid(), archived_at: null, created_at: now(), updated_at: now(), code: '', description: '', category_id: null, ...body }
      list.push(row)
      if (table === 'products') refreshProductPaths(db)
      return respond([row])
    }

    if (req.method() === 'PATCH') {
      if (table === 'profiles') {
        const p = db.profiles[user.id]!
        Object.assign(p, body)
        return respond([{ id: user.id, ...p }])
      }
      if (table === 'companies') {
        Object.assign(db.company, body)
        return respond([db.company])
      }
      if (table === 'company_settings') {
        Object.assign(db.settings, body)
        return respond([db.settings])
      }
      const list = source(db, table)
      if (!list) return json(route, 403, { code: '42501', message: 'permission denied' })
      const ids = new Set(filterRows(tableRows(db, table, user.id), url.searchParams).map((r) => r.id))
      const changed = list.filter((r) => ids.has(r.id))
      if (table === 'product_categories') {
        for (const r of changed) {
          const dup = categoryConflict(db, { ...r, ...body }, r.id)
          if (dup) return json(route, 409, dup)
        }
      }
      for (const r of changed) Object.assign(r, body, { updated_at: now() })
      if (table === 'products' || table === 'product_categories') refreshProductPaths(db)
      return respond(changed)
    }

    if (req.method() === 'DELETE' && table === 'product_categories') {
      const ids = new Set(filterRows(tableRows(db, table, user.id), url.searchParams).map((r) => r.id))
      // Borra también sus subcategorías; los productos quedan sin categoría.
      db.categories = db.categories.filter((c) => !ids.has(c.id) && !ids.has(c.parent_id))
      refreshProductPaths(db)
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } })
    }

    return json(route, 405, { message: 'method not allowed' })
  })
  return db
}

/** Inicia sesión directamente (sin pasar por el formulario), como si el usuario ya hubiera ingresado. */
export async function signInAs(page: Page, user: FakeUser = ROSA) {
  await page.goto('/login')
  await page.evaluate((session) => {
    localStorage.clear()
    sessionStorage.clear()
    localStorage.setItem('cotiza.auth', JSON.stringify(session))
  }, sessionFor(user))
}
