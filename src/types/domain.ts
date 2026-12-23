/**
 * Tipos del dominio. Reflejan el modelo de datos propuesto en docs/database.md.
 * Los importes monetarios SIEMPRE viajan como string decimal ("1234.50"),
 * nunca como number, para evitar errores de punto flotante.
 */

export type Currency = 'PEN' | 'USD'

/** Modalidad de IGV de una cotización */
export type TaxMode = 'excluded' | 'included' | 'none'

export type DiscountType = 'percent' | 'amount'

/** 'issued' (Emitida): numerada y congelada, pero el usuario aún no confirmó que la envió */
export type QuotationStatus = 'draft' | 'issued' | 'sent' | 'accepted' | 'rejected' | 'expired'

export type ClientKind = 'person' | 'company'

export type ProductKind = 'product' | 'service'

/** Color de las cotizaciones del negocio (ver lib/documentColors) */
export type DocumentColor = 'violet' | 'blue' | 'green' | 'amber' | 'red' | 'slate'

export type SubscriptionStatus = 'trial' | 'active' | 'expired' | 'suspended' | 'cancelled'

export interface Profile {
  fullName: string
  email: string
  /** Terminó la configuración inicial */
  onboarded: boolean
  /** Administrador de la plataforma (panel /admin). Solo se marca desde el SQL Editor. */
  isAdmin: boolean
}

export interface Company {
  id: string
  tradeName: string
  legalName: string
  ruc: string
  address: string
  phone: string
  email: string
  logoDataUrl: string | null
  bankInfo: string
  /** Color de las cotizaciones (encabezado y total del documento) */
  brandColor: DocumentColor
}

export interface QuoteSettings {
  defaultCurrency: Currency
  taxRate: string // "18"
  taxMode: TaxMode
  numberPrefix: string // "COT-"
  validityDays: number
  defaultTerms: string
  defaultNotes: string
  paymentMethod: string
}

export interface Client {
  id: string
  companyId: string
  kind: ClientKind
  name: string
  documentNumber: string // DNI (8) o RUC (11), opcional
  phone: string
  email: string
  address: string
  contactName: string
  notes: string
  archived: boolean
  createdAt: string
  updatedAt: string
}

export interface Product {
  id: string
  companyId: string
  kind: ProductKind
  name: string
  code: string
  description: string
  unit: string
  unitPrice: string
  currency: Currency
  /** Categoría o subcategoría (null = sin categoría) */
  categoryId: string | null
  /** Ruta legible calculada por la base de datos: "Impresos › Tarjetas" */
  category: string
  archived: boolean
  createdAt: string
  updatedAt: string
}

/** Categoría de productos. Con `parentId` es una subcategoría (solo hay dos niveles). */
export interface ProductCategory {
  id: string
  parentId: string | null
  name: string
}

/** Categoría con sus subcategorías, ordenadas por nombre */
export interface ProductCategoryNode extends ProductCategory {
  children: ProductCategory[]
}

/** Línea editable de cotización (borrador) */
export interface QuoteLineInput {
  key: string
  productId: string | null
  name: string
  description: string
  unit: string
  quantity: string
  unitPrice: string
  discountType: DiscountType
  discountValue: string
}

/** Cliente escrito a mano en una cotización en blanco (no se registra en Clientes). */
export type ManualClient = Pick<Client, 'name' | 'documentNumber' | 'phone' | 'email' | 'address'>

export interface QuoteDraft {
  quotationId: string | null // si se está editando un borrador guardado o una emitida
  /** Número de la cotización EMITIDA que se está editando (conserva su número). */
  editingNumber?: string | null
  clientId: string | null
  /** Cotización en blanco: cliente escrito a mano (entonces no hay `clientId`). */
  manualClient?: ManualClient | null
  currency: Currency
  taxMode: TaxMode
  taxRate: string
  lines: QuoteLineInput[]
  globalDiscountType: DiscountType
  globalDiscountValue: string
  issueDate: string // YYYY-MM-DD
  validUntil: string // YYYY-MM-DD
  terms: string
  paymentMethod: string
  notes: string
}

/** Copia histórica inmutable guardada al emitir */
export interface QuotationSnapshot {
  templateVersion: number
  /** `brandColor` es opcional: las copias emitidas antes de existir el color usan el morado */
  issuer: Pick<Company, 'tradeName' | 'legalName' | 'ruc' | 'address' | 'phone' | 'email' | 'logoDataUrl' | 'bankInfo'> & Partial<Pick<Company, 'brandColor'>>
  client: Pick<Client, 'kind' | 'name' | 'documentNumber' | 'phone' | 'email' | 'address' | 'contactName'>
}

export interface QuotationItem {
  id: string
  position: number
  productId: string | null
  name: string
  description: string
  unit: string
  quantity: string
  unitPrice: string
  discountType: DiscountType
  discountValue: string
  lineGross: string
  lineDiscount: string
  lineTotal: string
}

/** Evento del historial: un cambio de estado o una edición de la cotización emitida. */
export type HistoryEvent = QuotationStatus | 'edited'

export interface StatusChange {
  status: HistoryEvent
  at: string
}

export interface Quotation {
  id: string
  companyId: string
  /** Cliente registrado (null si se escribió a mano: ver `clientData`) */
  clientId: string | null
  clientData: QuotationSnapshot['client'] | null
  number: string | null // null mientras sea borrador
  /** Correlativo numérico del número (null en borradores) */
  numberSeq: number | null
  /** Archivada: oculta de la lista; conserva número e historial (se restaura). */
  archived: boolean
  status: QuotationStatus
  currency: Currency
  taxMode: TaxMode
  taxRate: string
  globalDiscountType: DiscountType
  globalDiscountValue: string
  items: QuotationItem[]
  itemsTotal: string
  globalDiscount: string
  subtotal: string
  tax: string
  total: string
  issueDate: string
  validUntil: string
  terms: string
  paymentMethod: string
  notes: string
  snapshot: QuotationSnapshot | null // solo emitidas
  statusHistory: StatusChange[]
  issuedAt: string | null
  createdAt: string
  updatedAt: string
  duplicatedFrom: string | null
}

export interface Plan {
  id: 'basic' | 'pro' | 'business'
  name: string
  monthlyPrice: string
  yearlyPrice: string
  maxUsers: number
  maxClients: number
  maxProducts: number
  maxQuotesPerMonth: number
  features: { pdfBranding: boolean; whatsapp: boolean; bulkExport: boolean; permissions: boolean }
  available: boolean
}

export interface Subscription {
  planId: Plan['id']
  status: SubscriptionStatus
  startedAt: string
  expiresAt: string
}

export interface Paginated<T> {
  rows: T[]
  total: number
  page: number
  pageSize: number
}

// ───────────────────────── Panel de administración (D-32) ─────────────────────────

/** Estado real de una cuenta: una prueba o un plan vencidos se muestran como "expired". */
export type AccountStatus = 'trial' | 'active' | 'expired' | 'suspended' | 'cancelled'
export type PaymentMethod = 'yape' | 'plin' | 'transfer' | 'cash' | 'other'

export interface AdminAccount {
  companyId: string
  tradeName: string
  legalName: string
  ruc: string
  phone: string
  companyEmail: string
  ownerName: string
  ownerEmail: string
  onboarded: boolean
  createdAt: string
  lastSignInAt: string | null
  planCode: Plan['id']
  planName: string
  status: AccountStatus
  periodStart: string
  periodEnd: string
  clients: number
  products: number
  quotations: number
  quotesThisMonth: number
}

export interface AdminPayment {
  id: string
  planCode: Plan['id']
  months: number
  /** Importe como texto decimal ("20.00") */
  amount: string
  currency: Currency
  method: PaymentMethod
  reference: string
  note: string
  periodEnd: string
  createdAt: string
  recordedBy: string
}

export interface AdminActivity {
  id: string
  action: 'grant_plan' | 'add_days' | 'suspend' | 'reactivate'
  details: { planCode?: Plan['id']; months?: number; amount?: string; method?: PaymentMethod; days?: number; note?: string; periodEnd?: string }
  createdAt: string
  adminName: string
}

export interface AdminAccountDetail extends AdminAccount {
  members: { name: string; email: string; role: 'owner' | 'member' }[]
  payments: AdminPayment[]
  activity: AdminActivity[]
}

export interface AdminStats {
  accounts: number
  trial: number
  active: number
  expired: number
  suspended: number
  newThisWeek: number
  /** Ingresos registrados este mes (soles), texto decimal */
  revenueThisMonth: string
}
