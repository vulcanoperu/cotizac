/**
 * Capa de acceso a datos (Supabase). Contrato estable para las pantallas:
 * ninguna pantalla habla con Supabase directamente.
 *
 * Seguridad: todo pasa por RLS. Las reglas críticas (límites del plan,
 * numeración, recálculo de importes, copia histórica, inmutabilidad) viven en
 * PostgreSQL (supabase/migrations). Aquí solo se traducen datos y errores.
 */
import { FunctionsFetchError, FunctionsHttpError, type PostgrestError } from '@supabase/supabase-js'
import { sumMoney } from '@/lib/currency/money'
import { periodRange, type PeriodKey } from '@/lib/dates'
import { DEFAULT_DOCUMENT_COLOR, isDocumentColor } from '@/lib/documentColors'
import { AppError } from '@/lib/errors'
import { queryClient } from '@/lib/queryClient'
import { getSupabase } from '@/lib/supabase'
import { useSession } from '@/stores/session'
import { readLocal, writeLocal } from './localCache'
import type {
  AccountStatus,
  AdminAccount,
  AdminAccountDetail,
  AdminStats,
  Client,
  ClientKind,
  Company,
  Currency,
  DiscountType,
  HistoryEvent,
  Paginated,
  PaymentMethod,
  Plan,
  Product,
  ProductCategory,
  ProductCategoryNode,
  ProductKind,
  Profile,
  Quotation,
  QuotationItem,
  QuotationSnapshot,
  QuotationStatus,
  QuoteDraft,
  QuoteSettings,
  StatusChange,
  Subscription,
  TaxMode,
} from '@/types/domain'

// ───────────────────────── Utilidades ─────────────────────────

const sb = () => getSupabase()

/** Igual que `private.normalize_search` en la base de datos: minúsculas y sin tildes. */
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

const likePattern = (term: string) => `%${normalize(term.trim()).replace(/[\\%_]/g, (c) => `\\${c}`)}%`

/** "2.000" → "2" · "1.500" → "1.5" */
function trimNumber(value: string | null | undefined): string {
  if (!value) return '0'
  return value.includes('.') ? value.replace(/\.?0+$/, '') : value
}

/** Precios: al menos 2 decimales. "45.5000" → "45.50" · "0.1250" → "0.125" */
function trimPrice(value: string | null | undefined): string {
  const t = trimNumber(value)
  const [int, dec = ''] = t.split('.')
  return `${int}.${dec.padEnd(2, '0')}`
}

const MESSAGES: Record<string, (detail: string[]) => AppError> = {
  subscription_expired: () =>
    new AppError('subscription_expired', 'Tu plan está vencido', 'Puedes consultar y descargar tu información, pero para crear registros nuevos necesitas renovar tu plan.'),
  limit_clients: ([plan, max]) =>
    new AppError('limit_reached', 'Llegaste al límite de clientes', `Tu plan ${plan} permite hasta ${max} clientes. Puedes eliminar o archivar los que ya no uses.`),
  limit_products: ([plan, max]) =>
    new AppError('limit_reached', 'Llegaste al límite de productos', `Tu plan ${plan} permite hasta ${max} productos. Puedes eliminar o archivar los que ya no vendas.`),
  limit_quotes: ([plan, max]) =>
    new AppError('limit_reached', 'Llegaste al límite de este mes', `Tu plan ${plan} incluye ${max} cotizaciones al mes. Tus borradores siguen guardados.`),
  already_issued: () => new AppError('invalid', 'Esta cotización ya fue emitida', 'Para cambiarla, ábrela y usa “Editar cotización”.'),
  not_issued: () => new AppError('invalid', 'Esta cotización es un borrador', 'Ábrela y usa “Continuar editando”.'),
  empty_quotation: () => new AppError('invalid', 'Agrega al menos un producto', 'Tu cotización necesita al menos un ítem.'),
  invalid_client: () => new AppError('invalid', 'Elige un cliente', 'Elige o escribe para quién es esta cotización.'),
  invalid_dates: () => new AppError('invalid', 'Revisa las fechas', 'La fecha de vencimiento no puede ser anterior a la fecha de emisión.'),
  invalid_status: () => new AppError('invalid', 'No se puede cambiar el estado', 'Primero emite la cotización.'),
  not_deletable: () => new AppError('invalid', 'Esta cotización no se puede eliminar', 'Ya se la enviaste a tu cliente. Puedes archivarla: se oculta de tu lista y conserva su número.'),
  not_archivable: () => new AppError('invalid', 'Esta cotización no se puede archivar', 'Solo se archivan las que ya enviaste. Si no la enviaste, puedes eliminarla.'),
  archived: () => new AppError('invalid', 'Esta cotización está archivada', 'Restáurala para cambiar su estado o editarla.'),
  invalid_start_number: () => new AppError('invalid', 'Revisa el número inicial', 'Escribe un número entero entre 1 y 999999.'),
  start_number_too_low: ([min]) =>
    new AppError('invalid', 'Ese número ya se usó', `Ya emitiste cotizaciones hasta el número ${Number(min) - 1}. Para no repetir números, usa ${min} o uno mayor.`),
  invalid_quotation: () => new AppError('invalid', 'Revisa la cotización', 'Algunos datos no son válidos. Revísalos e inténtalo otra vez.'),
  not_found: () => new AppError('not_found', 'No encontramos este registro', 'Es posible que el enlace no sea correcto.'),
  not_admin: () => new AppError('forbidden', 'Solo para administradores', 'Esta sección es solo para quienes administran Cotiza.'),
  invalid_plan: () => new AppError('invalid', 'Elige un plan', 'Selecciona uno de los planes de la lista.'),
  invalid_months: () => new AppError('invalid', 'Revisa la duración', 'Elige entre 1 y 36 meses.'),
  invalid_method: () => new AppError('invalid', 'Elige cómo pagó', 'Selecciona Yape, Plin, transferencia, efectivo u otro.'),
  invalid_days: () => new AppError('invalid', 'Revisa los días', 'Elige entre 1 y 366 días.'),
  account_suspended: () => new AppError('invalid', 'La cuenta está suspendida', 'Reactívala primero para regalarle días.'),
  not_member: () => new AppError('forbidden', 'No tienes acceso', 'Vuelve a ingresar con tu cuenta.'),
}

/** Traduce un error de PostgREST/PostgreSQL a un mensaje en lenguaje natural. */
export function fromDbError(error: PostgrestError | Error, notFound?: AppError): AppError {
  const e = error as Partial<PostgrestError>
  const known = e.message ? MESSAGES[e.message] : undefined
  if (known) return known((e.details ?? '').split('|'))
  if (!e.code && /fetch|network|load failed/i.test(e.message ?? '')) {
    return new AppError('network', 'No pudimos conectarnos', 'Revisa tu conexión a internet y vuelve a intentarlo.')
  }
  if (e.code === 'PGRST116' || e.code === '22P02') return notFound ?? MESSAGES.not_found!([])
  if (e.code === '42501' || e.code === 'PGRST301' || e.code === 'PGRST303') return MESSAGES.not_member!([])
  if (e.code === '23514' || e.code === '23502' || e.code === '22001') {
    return new AppError('invalid', 'Revisa estos datos', 'Algún campo tiene un valor que no podemos guardar. Revísalo e inténtalo otra vez.')
  }
  if (import.meta.env.DEV) console.error(error)
  return new AppError('unknown', 'Algo no salió como esperábamos', 'Vuelve a intentarlo en unos segundos. Si continúa, revisa tu conexión a internet.')
}

/** Devuelve `data` o lanza el error ya traducido. */
function unwrap<T>(res: { data: T | null; error: PostgrestError | null }, notFound?: AppError): T {
  if (res.error) throw fromDbError(res.error, notFound)
  if (res.data === null) throw notFound ?? MESSAGES.not_found!([])
  return res.data
}

function currentUserId(): string {
  const id = useSession.getState().userId
  if (!id) throw MESSAGES.not_member!([])
  return id
}

let companyCache: { userId: string; companyId: Promise<string> } | null = null

async function fetchCompanyId(userId: string): Promise<string> {
  const row = unwrap(await sb().from('company_members').select('company_id').eq('user_id', userId).order('created_at').limit(1).maybeSingle())
  const id = (row as unknown as { company_id: string }).company_id
  writeLocal(userId, 'companyId', id)
  return id
}

/**
 * Empresa del usuario (en el MVP, una por usuario). Se pide una sola vez aunque varias
 * pantallas la necesiten a la vez. Si este dispositivo ya la conocía, se usa al instante
 * y se confirma en segundo plano (si cambió, se recargan los datos).
 */
function companyId(): Promise<string> {
  const userId = currentUserId()
  if (companyCache?.userId === userId) return companyCache.companyId
  const known = readLocal(userId, 'companyId')
  let pending: Promise<string>
  if (known) {
    pending = Promise.resolve(known)
    void fetchCompanyId(userId).then(
      (fresh) => {
        if (fresh === known || companyCache?.companyId !== pending) return
        companyCache = { userId, companyId: Promise.resolve(fresh) }
        void queryClient.invalidateQueries()
      },
      () => {
        // No se pudo confirmar: olvidar lo recordado y volver a preguntar la próxima vez.
        if (companyCache?.companyId !== pending) return
        companyCache = null
        writeLocal(userId, 'companyId', undefined)
        void queryClient.invalidateQueries()
      },
    )
  } else {
    pending = fetchCompanyId(userId)
    // Si falla, permitir reintentar (no recordar una promesa rechazada).
    pending.catch(() => {
      if (companyCache?.companyId === pending) companyCache = null
    })
  }
  companyCache = { userId, companyId: pending }
  return pending
}

/** Empieza a buscar la empresa apenas se conoce la sesión, a la par que el perfil (no una tras otra). */
function warmUpSession(): void {
  void companyId().catch(() => undefined)
}
useSession.subscribe((s, prev) => {
  if (s.userId && s.userId !== prev.userId) warmUpSession()
})
if (useSession.getState().userId) warmUpSession()

function paginateRange(page: number, pageSize: number) {
  const safe = Math.max(1, page)
  return { from: (safe - 1) * pageSize, to: safe * pageSize - 1, page: safe }
}

// ───────────────────────── Logotipos (Storage privado) ─────────────────────────

const LOGO_BUCKET = 'logos'
const logoCache = new Map<string, Promise<string | null>>()

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer el logotipo'))
    reader.readAsDataURL(blob)
  })
}

/** Descarga el logotipo como data URL (lo necesitan la vista previa y el PDF). Sin logotipo → null. */
function resolveLogo(path: string | null | undefined): Promise<string | null> {
  if (!path) return Promise.resolve(null)
  let cached = logoCache.get(path)
  if (!cached) {
    cached = sb()
      .storage.from(LOGO_BUCKET)
      .download(path)
      .then(({ data, error }) => (error || !data ? null : blobToDataUrl(data)))
      .catch(() => null)
    logoCache.set(path, cached)
    // Si falló, permitir reintentar más tarde.
    void cached.then((v) => v === null && logoCache.delete(path))
  }
  return cached
}

async function uploadLogo(cid: string, dataUrl: string): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob()
  const ext = blob.type === 'image/png' ? 'png' : 'jpg'
  const path = `${cid}/${crypto.randomUUID()}.${ext}`
  const { error } = await sb().storage.from(LOGO_BUCKET).upload(path, blob, { contentType: blob.type, upsert: false })
  if (error) {
    throw new AppError('unknown', 'No pudimos subir tu logotipo', 'Prueba con una imagen PNG o JPG más liviana, o inténtalo otra vez en unos segundos.')
  }
  logoCache.set(path, Promise.resolve(dataUrl))
  return path
}

// ───────────────────────── Perfil y empresa ─────────────────────────

export async function getProfile(): Promise<Profile> {
  const userId = currentUserId()
  const row = unwrap(await sb().from('profiles').select('full_name, onboarded_at, is_platform_admin').eq('id', userId).maybeSingle()) as {
    full_name: string
    onboarded_at: string | null
    is_platform_admin: boolean
  }
  const onboarded = row.onboarded_at !== null
  const isAdmin = row.is_platform_admin === true
  writeLocal(userId, 'profile', { fullName: row.full_name, onboarded, isAdmin })
  return { fullName: row.full_name, email: useSession.getState().email, onboarded, isAdmin }
}

/** Perfil recordado en este dispositivo (para mostrar la app sin esperar); luego se confirma con el servidor. */
export function rememberedProfile(): Profile | undefined {
  const { userId, email } = useSession.getState()
  const p = userId ? readLocal(userId, 'profile') : undefined
  return p && { isAdmin: false, ...p, email }
}

export async function updateProfile(input: { fullName: string }): Promise<Profile> {
  const userId = currentUserId()
  unwrap(await sb().from('profiles').update({ full_name: input.fullName.trim() }).eq('id', userId).select('id').maybeSingle())
  return getProfile()
}

export async function completeOnboarding(): Promise<Profile> {
  const userId = currentUserId()
  unwrap(await sb().from('profiles').update({ onboarded_at: new Date().toISOString() }).eq('id', userId).select('id').maybeSingle())
  return getProfile()
}

interface CompanyRow {
  id: string
  trade_name: string
  legal_name: string
  ruc: string
  address: string
  phone: string
  email: string
  bank_info: string
  logo_path: string | null
  brand_color: string
}

const COMPANY_COLUMNS = 'id, trade_name, legal_name, ruc, address, phone, email, bank_info, logo_path, brand_color'

async function toCompany(r: CompanyRow): Promise<Company> {
  return {
    id: r.id,
    tradeName: r.trade_name,
    legalName: r.legal_name,
    ruc: r.ruc,
    address: r.address,
    phone: r.phone,
    email: r.email,
    bankInfo: r.bank_info,
    logoDataUrl: await resolveLogo(r.logo_path),
    brandColor: isDocumentColor(r.brand_color) ? r.brand_color : DEFAULT_DOCUMENT_COLOR,
  }
}

async function getCompanyRow(): Promise<CompanyRow> {
  const cid = await companyId()
  return unwrap(await sb().from('companies').select(COMPANY_COLUMNS).eq('id', cid).maybeSingle()) as CompanyRow
}

export async function getCompany(): Promise<Company> {
  return toCompany(await getCompanyRow())
}

export async function updateCompany(input: Partial<Omit<Company, 'id'>>): Promise<Company> {
  const current = await getCompanyRow()
  const patch: Record<string, unknown> = {}
  if (input.tradeName !== undefined) patch.trade_name = input.tradeName.trim()
  if (input.legalName !== undefined) patch.legal_name = input.legalName.trim()
  if (input.ruc !== undefined) patch.ruc = input.ruc.trim()
  if (input.address !== undefined) patch.address = input.address.trim()
  if (input.phone !== undefined) patch.phone = input.phone.trim()
  if (input.email !== undefined) patch.email = input.email.trim()
  if (input.bankInfo !== undefined) patch.bank_info = input.bankInfo.trim()
  if (input.brandColor !== undefined) patch.brand_color = input.brandColor
  if (input.logoDataUrl !== undefined) {
    if (input.logoDataUrl === null) {
      patch.logo_path = null
    } else if (input.logoDataUrl !== (await resolveLogo(current.logo_path))) {
      // Logotipo nuevo: archivo nuevo (los anteriores siguen en las cotizaciones emitidas).
      patch.logo_path = await uploadLogo(current.id, input.logoDataUrl)
    }
  }
  if (Object.keys(patch).length === 0) return toCompany(current)
  const row = unwrap(await sb().from('companies').update(patch).eq('id', current.id).select(COMPANY_COLUMNS).maybeSingle()) as CompanyRow
  return toCompany(row)
}

interface SettingsRow {
  default_currency: Currency
  tax_rate: string
  tax_mode: TaxMode
  number_prefix: string
  validity_days: number
  default_terms: string
  payment_method: string
  default_notes: string
}

const SETTINGS_COLUMNS = 'default_currency, tax_rate::text, tax_mode, number_prefix, validity_days, default_terms, payment_method, default_notes'

function toSettings(r: SettingsRow): QuoteSettings {
  return {
    defaultCurrency: r.default_currency,
    taxRate: trimNumber(r.tax_rate),
    taxMode: r.tax_mode,
    numberPrefix: r.number_prefix,
    validityDays: r.validity_days,
    defaultTerms: r.default_terms,
    defaultNotes: r.default_notes,
    paymentMethod: r.payment_method,
  }
}

export async function getQuoteSettings(): Promise<QuoteSettings> {
  const cid = await companyId()
  return toSettings(unwrap(await sb().from('company_settings').select(SETTINGS_COLUMNS).eq('company_id', cid).maybeSingle()) as unknown as SettingsRow)
}

export async function updateQuoteSettings(input: Partial<QuoteSettings>): Promise<QuoteSettings> {
  const cid = await companyId()
  const patch: Record<string, unknown> = {}
  if (input.defaultCurrency !== undefined) patch.default_currency = input.defaultCurrency
  if (input.taxRate !== undefined) patch.tax_rate = input.taxRate
  if (input.taxMode !== undefined) patch.tax_mode = input.taxMode
  if (input.numberPrefix !== undefined) patch.number_prefix = input.numberPrefix
  if (input.validityDays !== undefined) patch.validity_days = input.validityDays
  if (input.defaultTerms !== undefined) patch.default_terms = input.defaultTerms
  if (input.defaultNotes !== undefined) patch.default_notes = input.defaultNotes
  if (input.paymentMethod !== undefined) patch.payment_method = input.paymentMethod
  const row = unwrap(await sb().from('company_settings').update(patch).eq('company_id', cid).select(SETTINGS_COLUMNS).maybeSingle())
  return toSettings(row as unknown as SettingsRow)
}

/** Numeración de las cotizaciones emitidas. */
export interface QuotationNumbering {
  /** Número que recibirá la próxima cotización que emitas */
  nextNumber: number
  /** Número inicial elegido (la numeración nunca baja de él al eliminar) */
  startNumber: number
  /** Mínimo permitido: la emitida más alta + 1 (evita números repetidos) */
  minNumber: number
}

export async function getQuotationNumbering(): Promise<QuotationNumbering> {
  return unwrap(await sb().rpc('get_quotation_numbering')) as QuotationNumbering
}

/** Elige con qué número sigue la numeración. La base de datos impide repetir números. */
export async function setQuotationStartNumber(n: number): Promise<QuotationNumbering> {
  return unwrap(await sb().rpc('set_quotation_start_number', { p_number: n })) as QuotationNumbering
}

// ───────────────────────── Plan y consumo ─────────────────────────

export interface PlanUsage {
  plan: Plan
  plans: Plan[]
  subscription: Subscription
  clients: number
  products: number
  quotesThisMonth: number
  users: number
}

interface PlanRow {
  code: Plan['id']
  name: string
  monthly_price: string
  yearly_price: string
  max_users: number
  max_clients: number
  max_products: number
  max_quotes_per_month: number
  features: Plan['features']
  is_available: boolean
}

function toPlan(r: PlanRow): Plan {
  return {
    id: r.code,
    name: r.name,
    monthlyPrice: r.monthly_price,
    yearlyPrice: r.yearly_price,
    maxUsers: r.max_users,
    maxClients: r.max_clients,
    maxProducts: r.max_products,
    maxQuotesPerMonth: r.max_quotes_per_month,
    features: r.features,
    available: r.is_available,
  }
}

const PLAN_COLUMNS = 'code, name, monthly_price::text, yearly_price::text, max_users, max_clients, max_products, max_quotes_per_month, features, is_available'

/** Todos los planes (también los "próximamente"), en orden. */
export async function listPlans(): Promise<Plan[]> {
  return (unwrap(await sb().from('plans').select(PLAN_COLUMNS).order('sort_order')) as unknown as PlanRow[]).map(toPlan)
}

export async function getPlanUsage(): Promise<PlanUsage> {
  const [usageRes, plansRes] = await Promise.all([sb().rpc('get_plan_usage'), sb().from('plans').select(PLAN_COLUMNS).order('sort_order')])
  const usage = unwrap(usageRes) as { planCode: Plan['id']; subscription: Subscription; clients: number; products: number; quotesThisMonth: number; users: number }
  const plans = (unwrap(plansRes) as unknown as PlanRow[]).map(toPlan)
  const plan = plans.find((p) => p.id === usage.planCode) ?? plans[0]!
  return { plan, plans, subscription: usage.subscription, clients: usage.clients, products: usage.products, quotesThisMonth: usage.quotesThisMonth, users: usage.users }
}

// ───────────────────────── Inicio ─────────────────────────

export interface HomeCounts {
  clients: number
  products: number
  quotations: number
}

export async function getHomeCounts(): Promise<HomeCounts> {
  const userId = currentUserId()
  const counts = unwrap(await sb().rpc('get_home_counts')) as HomeCounts
  writeLocal(userId, 'hasQuotations', counts.quotations > 0)
  return counts
}

/** Si en este dispositivo ya se vio que el negocio tiene cotizaciones (para abrir el inicio sin esperar). */
export function remembersQuotations(): boolean {
  const { userId } = useSession.getState()
  return Boolean(userId && readLocal(userId, 'hasQuotations'))
}

/** Si la persona ya revisó y guardó los datos de su negocio en este dispositivo. */
export function businessReviewed(): boolean {
  const { userId } = useSession.getState()
  return Boolean(userId && readLocal(userId, 'businessReviewed'))
}

export function markBusinessReviewed(): void {
  writeLocal(currentUserId(), 'businessReviewed', true)
}

// ───────────────────────── Clientes ─────────────────────────

export type ClientInput = Omit<Client, 'id' | 'companyId' | 'archived' | 'createdAt' | 'updatedAt'>

export interface ListClientsParams {
  search?: string
  page?: number
  pageSize?: number
  archived?: boolean
}

interface ClientRow {
  id: string
  company_id: string
  kind: ClientKind
  name: string
  document_number: string
  phone: string
  email: string
  address: string
  contact_name: string
  notes: string
  archived_at: string | null
  created_at: string
  updated_at: string
}

const CLIENT_COLUMNS = 'id, company_id, kind, name, document_number, phone, email, address, contact_name, notes, archived_at, created_at, updated_at'

function toClient(r: ClientRow): Client {
  return {
    id: r.id,
    companyId: r.company_id,
    kind: r.kind,
    name: r.name,
    documentNumber: r.document_number,
    phone: r.phone,
    email: r.email,
    address: r.address,
    contactName: r.contact_name,
    notes: r.notes,
    archived: r.archived_at !== null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

function clientPatch(input: ClientInput) {
  return {
    kind: input.kind,
    name: input.name.trim(),
    document_number: input.documentNumber.trim(),
    phone: input.phone.trim(),
    email: input.email.trim(),
    address: input.address.trim(),
    contact_name: input.contactName.trim(),
    notes: input.notes.trim(),
  }
}

const clientNotFound = () => new AppError('not_found', 'No encontramos este cliente', 'Es posible que se haya archivado o que el enlace no sea correcto.')

export async function listClients({ search = '', page = 1, pageSize = 8, archived = false }: ListClientsParams = {}): Promise<Paginated<Client>> {
  const cid = await companyId()
  const run = (p: number) => {
    const { from, to } = paginateRange(p, pageSize)
    let q = sb().from('clients').select(CLIENT_COLUMNS, { count: 'exact' }).eq('company_id', cid)
    q = archived ? q.not('archived_at', 'is', null) : q.is('archived_at', null)
    if (search.trim()) q = q.ilike('search_text', likePattern(search))
    return q.order('name').order('id').range(from, to)
  }
  let res = await run(page)
  let current = Math.max(1, page)
  if (res.error?.code === 'PGRST103') {
    current = 1
    res = await run(1)
  }
  const rows = (unwrap(res) as ClientRow[]).map(toClient)
  return { rows, total: res.count ?? rows.length, page: current, pageSize }
}

export async function getClient(id: string): Promise<Client> {
  return toClient(unwrap(await sb().from('clients').select(CLIENT_COLUMNS).eq('id', id).maybeSingle(), clientNotFound()) as ClientRow)
}

export async function createClient(input: ClientInput): Promise<Client> {
  const cid = await companyId()
  return toClient(unwrap(await sb().from('clients').insert({ ...clientPatch(input), company_id: cid }).select(CLIENT_COLUMNS).single()) as ClientRow)
}

export async function updateClient(id: string, input: ClientInput): Promise<Client> {
  return toClient(unwrap(await sb().from('clients').update(clientPatch(input)).eq('id', id).select(CLIENT_COLUMNS).maybeSingle(), clientNotFound()) as ClientRow)
}

export async function setClientArchived(id: string, archived: boolean): Promise<Client> {
  const patch = { archived_at: archived ? new Date().toISOString() : null }
  return toClient(unwrap(await sb().from('clients').update(patch).eq('id', id).select(CLIENT_COLUMNS).maybeSingle(), clientNotFound()) as ClientRow)
}

/** ¿El cliente aparece en alguna cotización (borradores y archivadas incluidas)? Si no, se puede eliminar. */
export async function isClientInUse(id: string): Promise<boolean> {
  const rows = unwrap(await sb().from('quotations').select('id').eq('client_id', id).limit(1)) as unknown[]
  return rows.length > 0
}

/** Elimina un cliente que nunca se usó en una cotización (la base de datos lo comprueba). */
export async function deleteClient(id: string): Promise<void> {
  const res = await sb().rpc('delete_client', { p_id: id })
  if (res.error?.message === 'in_use') {
    throw new AppError('invalid', 'Este cliente ya tiene cotizaciones', 'Por eso no se elimina: sus cotizaciones lo necesitan. Puedes archivarlo para ocultarlo de tu lista.')
  }
  if (res.error) throw fromDbError(res.error, clientNotFound())
}

export interface MoneyByCurrency {
  PEN: string
  USD: string
}

export interface ClientStats {
  quotations: number
  quoted: MoneyByCurrency
  accepted: MoneyByCurrency
  lastQuotationDate: string | null
}

type MoneyRow = { currency: Currency; total: string; status?: QuotationStatus; issue_date?: string }

function moneyBy(rows: MoneyRow[]): MoneyByCurrency {
  const sum = (cur: Currency) => sumMoney(rows.filter((q) => q.currency === cur).map((q) => q.total))
  return { PEN: sum('PEN'), USD: sum('USD') }
}

export async function getClientStats(id: string): Promise<ClientStats> {
  const rows = unwrap(
    await sb().from('quotations').select('currency, total::text, status, issue_date').eq('client_id', id).neq('status', 'draft').order('issue_date', { ascending: false }),
  ) as unknown as MoneyRow[]
  return {
    quotations: rows.length,
    quoted: moneyBy(rows),
    accepted: moneyBy(rows.filter((q) => q.status === 'accepted')),
    lastQuotationDate: rows[0]?.issue_date ?? null,
  }
}

/** Actividad comercial del inicio: cotizaciones emitidas en el período (por fecha de emisión). */
export interface Activity {
  /** Total de las emitidas (cualquier estado menos borrador), por moneda */
  quoted: MoneyByCurrency
  /** Total de las aceptadas, por moneda */
  accepted: MoneyByCurrency
  /** Emitidas o enviadas que el cliente aún no responde (sin las archivadas) */
  pending: number
}

export async function getActivity(period: PeriodKey): Promise<Activity> {
  const cid = await companyId()
  const { from, to } = periodRange(period)
  const rows = unwrap(
    await sb()
      .from('quotations')
      .select('currency, total::text, status, archived_at')
      .eq('company_id', cid)
      .neq('status', 'draft')
      .gte('issue_date', from)
      .lt('issue_date', to)
      .limit(10000),
  ) as unknown as (MoneyRow & { archived_at: string | null })[]
  return {
    quoted: moneyBy(rows),
    accepted: moneyBy(rows.filter((q) => q.status === 'accepted')),
    pending: rows.filter((q) => (q.status === 'issued' || q.status === 'sent') && !q.archived_at).length,
  }
}

// ───────────────────────── Consulta de RUC / DNI ─────────────────────────

/** Datos que devuelve la Edge Function `consulta-documento` (SUNAT o RENIEC vía Decolecta). */
export type DocumentLookup =
  | { found: true; source: 'reniec'; documentNumber: string; name: string }
  | { found: true; source: 'sunat'; documentNumber: string; name: string; address: string; status: string; condition: string }
  | { found: false }

const LOOKUP_ERRORS: Record<string, AppError> = {
  lookup_not_configured: new AppError('unavailable', 'Búsqueda automática no activada', 'Escribe los datos a mano. La búsqueda por RUC y DNI se activa en la configuración de Supabase.'),
  lookup_quota: new AppError('limit_reached', 'Se agotaron las búsquedas del mes', 'Escribe los datos a mano. Las búsquedas automáticas se renuevan el próximo mes.'),
  invalid_document: new AppError('invalid', 'Revisa el número', 'El DNI debe tener 8 dígitos y el RUC 11.'),
}

/**
 * Nombre (slug) de la Edge Function. Si se publicó desde el panel con otro nombre
 * (el panel propone uno al azar y no se puede cambiar después), se indica en .env.local.
 */
const LOOKUP_FUNCTION = (import.meta.env.VITE_LOOKUP_FUNCTION as string | undefined)?.trim() || 'consulta-documento'

/**
 * "Despierta" la función al abrir el formulario: así la primera búsqueda no espera
 * el arranque y el navegador ya tiene el permiso de acceso (CORS). No gasta búsquedas.
 * Si falla no pasa nada: la búsqueda real lo intentará igual.
 */
export async function warmDocumentLookup(): Promise<void> {
  await sb()
    .functions.invoke(LOOKUP_FUNCTION, { body: { warmup: true } })
    .catch(() => undefined)
}

export async function lookupDocument(numero: string): Promise<DocumentLookup> {
  const { data, error } = await sb().functions.invoke<DocumentLookup>(LOOKUP_FUNCTION, { body: { numero } })
  if (!error && data) return data
  if (error instanceof FunctionsFetchError) throw new AppError('network', 'Sin conexión', 'No pudimos buscar el documento. Escribe los datos a mano o inténtalo de nuevo.')
  if (error instanceof FunctionsHttpError) {
    const res = error.context as Response
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    const known = body.error ? LOOKUP_ERRORS[body.error] : undefined
    if (known) throw known
    // 404 de la pasarela: la función aún no se publicó en Supabase.
    if (res.status === 404) throw LOOKUP_ERRORS.lookup_not_configured!
  }
  throw new AppError('unknown', 'No pudimos buscar el documento', 'Escribe los datos a mano o inténtalo de nuevo en unos segundos.')
}

// ───────────────────────── Productos ─────────────────────────

export type ProductInput = Omit<Product, 'id' | 'companyId' | 'archived' | 'createdAt' | 'updatedAt' | 'category'>

export interface ListProductsParams {
  search?: string
  kind?: ProductKind | 'all'
  page?: number
  pageSize?: number
  archived?: boolean
  /** Filtra por estas categorías (una categoría + sus subcategorías). Vacío = todas. */
  categoryIds?: string[]
}

interface ProductRow {
  id: string
  company_id: string
  kind: ProductKind
  name: string
  code: string
  description: string
  unit: string
  unit_price: string
  currency: Currency
  category_id: string | null
  category: string
  archived_at: string | null
  created_at: string
  updated_at: string
}

const PRODUCT_COLUMNS = 'id, company_id, kind, name, code, description, unit, unit_price::text, currency, category_id, category, archived_at, created_at, updated_at'

function toProduct(r: ProductRow): Product {
  return {
    id: r.id,
    companyId: r.company_id,
    kind: r.kind,
    name: r.name,
    code: r.code,
    description: r.description,
    unit: r.unit,
    unitPrice: trimPrice(r.unit_price),
    currency: r.currency,
    categoryId: r.category_id,
    category: r.category,
    archived: r.archived_at !== null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

function productPatch(input: ProductInput) {
  return {
    kind: input.kind,
    name: input.name.trim(),
    code: input.code.trim(),
    description: input.description.trim(),
    unit: input.unit.trim(),
    unit_price: input.unitPrice || '0',
    currency: input.currency,
    category_id: input.categoryId || null,
  }
}

const productNotFound = () => new AppError('not_found', 'No encontramos este producto', 'Es posible que el enlace no sea correcto.')

export async function listProducts({ search = '', kind = 'all', page = 1, pageSize = 8, archived = false, categoryIds = [] }: ListProductsParams = {}): Promise<Paginated<Product>> {
  const cid = await companyId()
  const run = (p: number) => {
    const { from, to } = paginateRange(p, pageSize)
    let q = sb().from('products').select(PRODUCT_COLUMNS, { count: 'exact' }).eq('company_id', cid)
    q = archived ? q.not('archived_at', 'is', null) : q.is('archived_at', null)
    if (kind !== 'all') q = q.eq('kind', kind)
    if (categoryIds.length) q = q.in('category_id', categoryIds)
    if (search.trim()) q = q.ilike('search_text', likePattern(search))
    return q.order('name').order('id').range(from, to)
  }
  let res = await run(page)
  let current = Math.max(1, page)
  if (res.error?.code === 'PGRST103') {
    current = 1
    res = await run(1)
  }
  const rows = (unwrap(res) as unknown as ProductRow[]).map(toProduct)
  return { rows, total: res.count ?? rows.length, page: current, pageSize }
}

export async function getProduct(id: string): Promise<Product> {
  return toProduct(unwrap(await sb().from('products').select(PRODUCT_COLUMNS).eq('id', id).maybeSingle(), productNotFound()) as unknown as ProductRow)
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const cid = await companyId()
  return toProduct(unwrap(await sb().from('products').insert({ ...productPatch(input), company_id: cid }).select(PRODUCT_COLUMNS).single()) as unknown as ProductRow)
}

export async function updateProduct(id: string, input: ProductInput): Promise<Product> {
  // Cambiar el precio NO afecta cotizaciones existentes: cada ítem guarda su propio precio.
  return toProduct(unwrap(await sb().from('products').update(productPatch(input)).eq('id', id).select(PRODUCT_COLUMNS).maybeSingle(), productNotFound()) as unknown as ProductRow)
}

export async function setProductArchived(id: string, archived: boolean): Promise<Product> {
  const patch = { archived_at: archived ? new Date().toISOString() : null }
  return toProduct(unwrap(await sb().from('products').update(patch).eq('id', id).select(PRODUCT_COLUMNS).maybeSingle(), productNotFound()) as unknown as ProductRow)
}

/** ¿El producto aparece en alguna cotización (borradores incluidos)? Si no, se puede eliminar. */
export async function isProductInUse(id: string): Promise<boolean> {
  const rows = unwrap(await sb().from('quotation_items').select('id').eq('product_id', id).limit(1)) as unknown[]
  return rows.length > 0
}

/** Elimina un producto que nunca se usó en una cotización (la base de datos lo comprueba). */
export async function deleteProduct(id: string): Promise<void> {
  const res = await sb().rpc('delete_product', { p_id: id })
  if (res.error?.message === 'in_use') {
    throw new AppError('invalid', 'Este producto ya está en cotizaciones', 'Por eso no se elimina: esas cotizaciones lo necesitan. Puedes archivarlo para ocultarlo de tu catálogo.')
  }
  if (res.error) throw fromDbError(res.error, productNotFound())
}

/** Unidades usadas por el negocio (sin módulo extra). */
export async function listCustomUnits(): Promise<string[]> {
  const cid = await companyId()
  const rows = unwrap(await sb().from('products').select('unit').eq('company_id', cid).limit(1000)) as { unit: string }[]
  return [...new Set(rows.map((r) => r.unit))]
}

// ───────────────────────── Categorías de productos ─────────────────────────

interface CategoryRow {
  id: string
  parent_id: string | null
  name: string
}

const categoryErrors = (error: PostgrestError): AppError => {
  if (error.code === '23505') return new AppError('invalid', 'Ese nombre ya existe', 'Ya tienes una categoría con ese nombre en el mismo lugar. Usa otro nombre.')
  if (error.message === 'category_depth') return new AppError('invalid', 'Solo hay dos niveles', 'Una subcategoría no puede tener subcategorías.')
  return fromDbError(error, new AppError('not_found', 'No encontramos esta categoría', 'Es posible que se haya eliminado.'))
}

/** Arma el árbol: categorías con sus subcategorías, ordenadas alfabéticamente. */
export function buildCategoryTree(rows: ProductCategory[]): ProductCategoryNode[] {
  const byName = (a: ProductCategory, b: ProductCategory) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })
  return rows
    .filter((c) => c.parentId === null)
    .sort(byName)
    .map((c) => ({ ...c, children: rows.filter((s) => s.parentId === c.id).sort(byName) }))
}

export async function listProductCategories(): Promise<ProductCategoryNode[]> {
  const cid = await companyId()
  const res = await sb().from('product_categories').select('id, parent_id, name').eq('company_id', cid)
  if (res.error) throw categoryErrors(res.error)
  return buildCategoryTree((res.data as CategoryRow[]).map((r) => ({ id: r.id, parentId: r.parent_id, name: r.name })))
}

export async function createProductCategory(input: { name: string; parentId: string | null }): Promise<ProductCategory> {
  const cid = await companyId()
  const res = await sb()
    .from('product_categories')
    .insert({ company_id: cid, parent_id: input.parentId, name: input.name.trim() })
    .select('id, parent_id, name')
    .single()
  if (res.error) throw categoryErrors(res.error)
  const r = res.data as CategoryRow
  return { id: r.id, parentId: r.parent_id, name: r.name }
}

export async function renameProductCategory(id: string, name: string): Promise<void> {
  const res = await sb().from('product_categories').update({ name: name.trim() }).eq('id', id).select('id').single()
  if (res.error) throw categoryErrors(res.error)
}

/** Elimina la categoría y sus subcategorías. Sus productos quedan sin categoría. */
export async function deleteProductCategory(id: string): Promise<void> {
  const res = await sb().from('product_categories').delete().eq('id', id)
  if (res.error) throw categoryErrors(res.error)
}

// ───────────────────────── Cotizaciones ─────────────────────────

export interface QuotationRow extends Quotation {
  clientName: string
}

interface ItemRow {
  id: string
  position: number
  product_id: string | null
  name: string
  description: string
  unit: string
  quantity: string
  unit_price: string
  discount_type: DiscountType
  discount_value: string
  line_gross: string
  line_discount: string
  line_total: string
}

interface DbSnapshot {
  templateVersion: number
  issuer: Omit<QuotationSnapshot['issuer'], 'logoDataUrl'> & { logoPath?: string | null }
  client: QuotationSnapshot['client']
}

interface QuotationDbRow {
  id: string
  company_id: string
  client_id: string | null
  client_data: QuotationSnapshot['client'] | null
  client_name: string
  number: string | null
  status: QuotationStatus
  currency: Currency
  tax_mode: TaxMode
  tax_rate: string
  global_discount_type: DiscountType
  global_discount_value: string
  items_total: string
  global_discount: string
  subtotal: string
  tax: string
  total: string
  issue_date: string
  valid_until: string
  terms: string
  payment_method: string
  notes: string
  snapshot: DbSnapshot | null
  issued_at: string | null
  created_at: string
  updated_at: string
  duplicated_from: string | null
  quotation_items?: ItemRow[]
  number_seq: number | null
  archived_at: string | null
  quotation_status_history?: { status: HistoryEvent; changed_at: string }[]
}

const QUOTATION_COLUMNS =
  'id, company_id, client_id, client_data, client_name, number, status, currency, tax_mode, tax_rate::text, global_discount_type, global_discount_value::text, ' +
  'items_total::text, global_discount::text, subtotal::text, tax::text, total::text, issue_date, valid_until, terms, payment_method, notes, ' +
  'snapshot, issued_at, created_at, updated_at, duplicated_from, number_seq, archived_at'

const QUOTATION_DETAIL_COLUMNS =
  `${QUOTATION_COLUMNS}, quotation_items(id, position, product_id, name, description, unit, quantity::text, unit_price::text, discount_type, ` +
  'discount_value::text, line_gross::text, line_discount::text, line_total::text), quotation_status_history(status, changed_at)'

function toItem(r: ItemRow): QuotationItem {
  return {
    id: r.id,
    position: r.position,
    productId: r.product_id,
    name: r.name,
    description: r.description,
    unit: r.unit,
    quantity: trimNumber(r.quantity),
    unitPrice: trimPrice(r.unit_price),
    discountType: r.discount_type,
    discountValue: trimNumber(r.discount_value),
    lineGross: r.line_gross,
    lineDiscount: r.line_discount,
    lineTotal: r.line_total,
  }
}

async function toSnapshot(s: DbSnapshot | null, withLogo: boolean): Promise<QuotationSnapshot | null> {
  if (!s) return null
  const { logoPath, ...issuer } = s.issuer
  return { templateVersion: s.templateVersion, client: s.client, issuer: { ...issuer, logoDataUrl: withLogo ? await resolveLogo(logoPath) : null } }
}

async function toQuotation(r: QuotationDbRow, withLogo: boolean): Promise<QuotationRow> {
  const history: StatusChange[] = [...(r.quotation_status_history ?? [])]
    .sort((a, b) => a.changed_at.localeCompare(b.changed_at))
    .map((h) => ({ status: h.status, at: h.changed_at }))
  return {
    id: r.id,
    companyId: r.company_id,
    clientId: r.client_id,
    clientData: r.client_data ?? null,
    clientName: r.snapshot?.client.name ?? r.client_name,
    number: r.number,
    numberSeq: r.number_seq ?? null,
    archived: Boolean(r.archived_at),
    status: r.status,
    currency: r.currency,
    taxMode: r.tax_mode,
    taxRate: trimNumber(r.tax_rate),
    globalDiscountType: r.global_discount_type,
    globalDiscountValue: trimNumber(r.global_discount_value),
    items: [...(r.quotation_items ?? [])].sort((a, b) => a.position - b.position).map(toItem),
    itemsTotal: r.items_total,
    globalDiscount: r.global_discount,
    subtotal: r.subtotal,
    tax: r.tax,
    total: r.total,
    issueDate: r.issue_date,
    validUntil: r.valid_until,
    terms: r.terms,
    paymentMethod: r.payment_method,
    notes: r.notes,
    snapshot: await toSnapshot(r.snapshot, withLogo),
    statusHistory: history,
    issuedAt: r.issued_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    duplicatedFrom: r.duplicated_from,
  }
}

export interface ListQuotationsParams {
  search?: string
  status?: QuotationStatus | 'all'
  period?: PeriodKey | 'all'
  clientId?: string
  /** false: solo las de la lista (por defecto) · true: solo archivadas · 'all': todas */
  archived?: boolean | 'all'
  page?: number
  pageSize?: number
}

export interface QuotationList extends Paginated<QuotationRow> {
  totals: MoneyByCurrency
}

export async function listQuotations({ search = '', status = 'all', period = 'all', clientId, archived = false, page = 1, pageSize = 8 }: ListQuotationsParams = {}): Promise<QuotationList> {
  const cid = await companyId()
  // Mismos filtros para la página y para los totales.
  // Filtros comunes (tipo mínimo para no arrastrar los genéricos de PostgREST).
  interface Filterable {
    eq(c: string, v: string): Filterable
    gte(c: string, v: string): Filterable
    lt(c: string, v: string): Filterable
    ilike(c: string, v: string): Filterable
    is(c: string, v: null): Filterable
    not(c: string, op: string, v: null): Filterable
  }
  const filtered = <Q,>(builder: Q): Q => {
    let r = (builder as unknown as Filterable).eq('company_id', cid)
    if (status !== 'all') r = r.eq('status', status)
    if (period !== 'all') {
      const { from, to } = periodRange(period)
      r = r.gte('issue_date', from).lt('issue_date', to)
    }
    if (clientId) r = r.eq('client_id', clientId)
    if (archived !== 'all') r = archived ? r.not('archived_at', 'is', null) : r.is('archived_at', null)
    if (search.trim()) r = r.ilike('search_text', likePattern(search))
    return r as unknown as Q
  }

  const run = (p: number) => {
    const { from, to } = paginateRange(p, pageSize)
    return filtered(sb().from('quotations').select(QUOTATION_COLUMNS, { count: 'exact' }))
      .order('issue_date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, to)
  }

  const totalsQuery =
    status === 'draft'
      ? Promise.resolve({ data: [] as MoneyRow[], error: null })
      : filtered(sb().from('quotations').select('currency, total::text')).neq('status', 'draft').limit(10000)

  const [firstRes, totalsRes] = await Promise.all([run(page), totalsQuery])
  let res = firstRes
  let current = Math.max(1, page)
  if (res.error?.code === 'PGRST103') {
    current = 1
    res = await run(1)
  }
  const rows = await Promise.all((unwrap(res) as unknown as QuotationDbRow[]).map((r) => toQuotation(r, false)))
  const totalsRows = unwrap(totalsRes as { data: MoneyRow[] | null; error: PostgrestError | null })
  return { rows, total: res.count ?? rows.length, page: current, pageSize, totals: moneyBy(totalsRows) }
}

const quotationNotFound = () => new AppError('not_found', 'No encontramos esta cotización', 'Es posible que el enlace no sea correcto.')

export async function getQuotation(id: string): Promise<QuotationRow> {
  const row = unwrap(await sb().from('quotations').select(QUOTATION_DETAIL_COLUMNS).eq('id', id).maybeSingle(), quotationNotFound())
  return toQuotation(row as unknown as QuotationDbRow, true)
}

/** Lo que se envía a la base de datos: el borrador tal cual; ella recalcula todo. */
function draftPayload(draft: QuoteDraft) {
  return {
    ...draft,
    lines: draft.lines.map((l) => ({
      productId: l.productId,
      name: l.name,
      description: l.description,
      unit: l.unit,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      discountType: l.discountType,
      discountValue: l.discountValue,
    })),
  }
}

/** Guarda o actualiza un borrador. Los borradores NO consumen el límite mensual. */
export async function saveDraft(draft: QuoteDraft): Promise<Quotation> {
  const id = unwrap(await sb().rpc('save_quotation_draft', { p_draft: draftPayload(draft) })) as string
  return getQuotation(id)
}

/**
 * Emite la cotización. Una sola función transaccional en PostgreSQL valida la
 * suscripción y el límite mensual, numera, recalcula y guarda la copia histórica.
 */
export async function issueQuotation(draft: QuoteDraft): Promise<QuotationRow> {
  const id = unwrap(await sb().rpc('issue_quotation', { p_draft: draftPayload(draft) })) as string
  return getQuotation(id)
}

export async function changeQuotationStatus(id: string, status: QuotationStatus): Promise<Quotation> {
  const res = await sb().rpc('change_quotation_status', { p_id: id, p_status: status })
  if (res.error) throw fromDbError(res.error, quotationNotFound())
  return getQuotation(id)
}

/** Duplicar: crea un BORRADOR nuevo con los datos actuales (mecanismo de revisión). */
export async function duplicateQuotation(id: string): Promise<Quotation> {
  const copyId = unwrap(await sb().rpc('duplicate_quotation', { p_id: id }), quotationNotFound()) as string
  return getQuotation(copyId)
}

/**
 * Guarda los cambios de una cotización EMITIDA: conserva su número, la base de datos
 * recalcula, actualiza la copia histórica y la deja en "Emitida". No consume cupo.
 */
export async function updateIssuedQuotation(draft: QuoteDraft): Promise<QuotationRow> {
  if (!draft.quotationId) throw quotationNotFound()
  const res = await sb().rpc('update_issued_quotation', { p_id: draft.quotationId, p_draft: draftPayload(draft) })
  const id = unwrap(res, quotationNotFound()) as string
  return getQuotation(id)
}

export interface DeletedQuotation {
  /** Número que tenía (null si era borrador) */
  deletedNumber: string | null
  /** Número que recibirá la próxima cotización que emitas */
  nextNumber: string
}

/**
 * Elimina un borrador o una emitida que nunca se envió (las demás se archivan). La base de datos ajusta la numeración:
 * la próxima usa el número siguiente al más alto que quede. No devuelve el cupo del mes.
 */
export async function deleteQuotation(id: string): Promise<DeletedQuotation> {
  return unwrap(await sb().rpc('delete_quotation', { p_id: id }), quotationNotFound()) as DeletedQuotation
}

/**
 * Archiva o restaura una cotización que el cliente ya recibió. Archivada: se oculta
 * de la lista, conserva su número e historial y no se puede modificar.
 */
export async function setQuotationArchived(id: string, archived: boolean): Promise<QuotationRow> {
  const res = await sb().rpc('set_quotation_archived', { p_id: id, p_archived: archived })
  if (res.error) throw fromDbError(res.error, quotationNotFound())
  return getQuotation(id)
}

/** ¿Hay cotizaciones emitidas con un número posterior? (decide si eliminarla libera su número). */
export async function hasLaterQuotations(numberSeq: number): Promise<boolean> {
  const cid = await companyId()
  const res = await sb().from('quotations').select('id').eq('company_id', cid).gt('number_seq', numberSeq).limit(1)
  if (res.error) throw fromDbError(res.error)
  return res.data.length > 0
}

// ───────────────────────── Panel de administración (D-32) ─────────────────────────
// Todo pasa por funciones admin_* de la base de datos, que comprueban que quien llama es administrador.

export async function adminStats(): Promise<AdminStats> {
  return unwrap(await sb().rpc('admin_stats')) as AdminStats
}

export interface AdminListParams {
  search?: string
  status?: AccountStatus | 'all'
  page?: number
  pageSize?: number
}

export async function adminListAccounts({ search = '', status = 'all', page = 1, pageSize = 20 }: AdminListParams = {}): Promise<Paginated<AdminAccount>> {
  const r = unwrap(await sb().rpc('admin_list_accounts', { p_search: search.trim(), p_status: status, p_page: page, p_page_size: pageSize })) as {
    rows: AdminAccount[]
    total: number
    page: number
    pageSize: number
  }
  return { rows: r.rows, total: r.total, page: r.page, pageSize: r.pageSize }
}

const ACCOUNT_NOT_FOUND = new AppError('not_found', 'No encontramos esta cuenta', 'Es posible que el enlace no sea correcto.')

export async function adminGetAccount(companyId: string): Promise<AdminAccountDetail> {
  return unwrap(await sb().rpc('admin_get_account', { p_company_id: companyId }), ACCOUNT_NOT_FOUND) as AdminAccountDetail
}

export interface GrantPlanInput {
  companyId: string
  planCode: Plan['id']
  months: number
  /** Monto cobrado (texto decimal, en soles) */
  amount: string
  method: PaymentMethod
  reference?: string
  note?: string
}

export async function adminGrantPlan(input: GrantPlanInput): Promise<AdminAccountDetail> {
  return unwrap(
    await sb().rpc('admin_grant_plan', {
      p_company_id: input.companyId,
      p_plan_code: input.planCode,
      p_months: input.months,
      p_amount: input.amount,
      p_method: input.method,
      p_reference: input.reference ?? '',
      p_note: input.note ?? '',
    }),
    ACCOUNT_NOT_FOUND,
  ) as AdminAccountDetail
}

export async function adminAddDays(input: { companyId: string; days: number; note?: string }): Promise<AdminAccountDetail> {
  return unwrap(await sb().rpc('admin_add_days', { p_company_id: input.companyId, p_days: input.days, p_note: input.note ?? '' }), ACCOUNT_NOT_FOUND) as AdminAccountDetail
}

export async function adminSetSuspended(input: { companyId: string; suspended: boolean; note?: string }): Promise<AdminAccountDetail> {
  return unwrap(
    await sb().rpc('admin_set_suspended', { p_company_id: input.companyId, p_suspended: input.suspended, p_note: input.note ?? '' }),
    ACCOUNT_NOT_FOUND,
  ) as AdminAccountDetail
}
