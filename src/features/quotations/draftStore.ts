import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { calculateTotals, toDecimal } from '@/lib/currency/money'
import { addDays, limaDateKey } from '@/lib/dates'
import type { Currency, DiscountType, Product, Quotation, QuoteDraft, QuoteLineInput, QuoteSettings, TaxMode, ManualClient } from '@/types/domain'
import { EMPTY_MANUAL_CLIENT, manualClientErrors } from './manualClient'

/**
 * Borrador en curso (asistente guiado y cotización rápida comparten el mismo).
 * Se guarda en localStorage: si el usuario sale a registrar un cliente,
 * recarga la página o vuelve más tarde, no pierde lo que escribió.
 * Guardar el borrador en la "base de datos" es una acción explícita aparte.
 */

let lineSeq = 0
const newKey = () => `l${Date.now().toString(36)}${++lineSeq}`

const customLine = (): QuoteLineInput => ({ key: newKey(), productId: null, name: '', description: '', unit: 'Unidad', quantity: '1', unitPrice: '', discountType: 'percent', discountValue: '' })

/** Un ítem que la persona aún no empezó a llenar (no cuenta como avance). */
const isUntouched = (l: QuoteLineInput) => !l.productId && !l.name.trim() && !l.description.trim() && toDecimal(l.unitPrice).isZero()

export function isDraftInProgress(d: QuoteDraft | null): boolean {
  return Boolean(d && (d.clientId || d.manualClient?.name.trim() || d.lines.some((l) => !isUntouched(l))))
}

/** ¿Ya se sabe para quién es? (cliente registrado o escrito a mano, sin errores) */
export function hasClient(d: QuoteDraft | null): boolean {
  if (!d) return false
  return d.manualClient ? Object.keys(manualClientErrors(d.manualClient)).length === 0 : Boolean(d.clientId)
}

/** Cotización en blanco: cliente e ítems escritos a mano, con un primer ítem listo para llenar. */
export function blankDraft(settings: QuoteSettings): QuoteDraft {
  return { ...emptyDraft(settings), manualClient: EMPTY_MANUAL_CLIENT, lines: [customLine()] }
}

export function emptyDraft(settings: QuoteSettings): QuoteDraft {
  const today = limaDateKey()
  return {
    quotationId: null,
    clientId: null,
    manualClient: null,
    currency: settings.defaultCurrency,
    taxMode: settings.taxMode,
    taxRate: settings.taxRate,
    lines: [],
    globalDiscountType: 'percent',
    globalDiscountValue: '',
    issueDate: today,
    validUntil: addDays(today, settings.validityDays),
    terms: settings.defaultTerms,
    paymentMethod: settings.paymentMethod,
    notes: settings.defaultNotes,
  }
}

/**
 * Borrador a partir de una cotización guardada. Un borrador conserva su id (se sigue
 * editando); una emitida solo si se pide `editIssued` (editar conservando el número).
 * Sin `editIssued`, una emitida da un borrador nuevo.
 */
export function draftFromQuotation(q: Quotation, opts: { editIssued?: boolean } = {}): QuoteDraft {
  const editIssued = Boolean(opts.editIssued && q.status !== 'draft' && q.number)
  return {
    quotationId: q.status === 'draft' || editIssued ? q.id : null,
    editingNumber: editIssued ? q.number : null,
    clientId: q.clientId,
    manualClient: q.clientData && {
      name: q.clientData.name,
      documentNumber: q.clientData.documentNumber,
      phone: q.clientData.phone,
      email: q.clientData.email,
      address: q.clientData.address,
    },
    currency: q.currency,
    taxMode: q.taxMode,
    taxRate: q.taxRate,
    lines: q.items.map((it) => ({
      key: newKey(),
      productId: it.productId,
      name: it.name,
      description: it.description,
      unit: it.unit,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      discountType: it.discountType,
      discountValue: it.discountValue,
    })),
    globalDiscountType: q.globalDiscountType,
    globalDiscountValue: q.globalDiscountValue,
    issueDate: q.issueDate,
    validUntil: q.validUntil,
    terms: q.terms,
    paymentMethod: q.paymentMethod,
    notes: q.notes,
  }
}

interface DraftState {
  draft: QuoteDraft | null
  dirty: boolean
  start: (settings: QuoteSettings) => void
  load: (draft: QuoteDraft) => void
  clear: () => void
  startBlank: (settings: QuoteSettings) => void
  setClient: (clientId: string | null) => void
  setManualClient: (patch: Partial<ManualClient>) => void
  /** Deja de escribir al cliente a mano: se elige uno registrado. */
  pickSavedClient: () => void
  setCurrency: (c: Currency) => void
  setTaxMode: (m: TaxMode) => void
  setTaxRate: (r: string) => void
  addProduct: (p: Product) => 'added' | 'incremented'
  addCustomLine: () => string
  updateLine: (key: string, patch: Partial<QuoteLineInput>) => void
  removeLine: (key: string) => void
  setGlobalDiscount: (type: DiscountType, value: string) => void
  setMeta: (patch: Partial<Pick<QuoteDraft, 'issueDate' | 'validUntil' | 'terms' | 'paymentMethod' | 'notes'>>) => void
}

export const useDraft = create<DraftState>()(
  persist(
    (set, get) => {
      const patch = (fn: (d: QuoteDraft) => QuoteDraft) => {
        const d = get().draft
        if (d) set({ draft: fn(d), dirty: true })
      }
      return {
        draft: null,
        dirty: false,
        start: (settings) => set({ draft: emptyDraft(settings), dirty: false }),
        startBlank: (settings) => set({ draft: blankDraft(settings), dirty: false }),
        load: (draft) => set({ draft, dirty: false }),
        clear: () => set({ draft: null, dirty: false }),
        setClient: (clientId) => patch((d) => ({ ...d, clientId, manualClient: clientId ? null : d.manualClient })),
        setManualClient: (p) => patch((d) => ({ ...d, clientId: null, manualClient: { ...(d.manualClient ?? EMPTY_MANUAL_CLIENT), ...p } })),
        pickSavedClient: () => patch((d) => ({ ...d, manualClient: null, lines: d.lines.filter((l) => !isUntouched(l)) })),
        setCurrency: (currency) => patch((d) => ({ ...d, currency })),
        setTaxMode: (taxMode) => patch((d) => ({ ...d, taxMode })),
        setTaxRate: (taxRate) => patch((d) => ({ ...d, taxRate })),
        addProduct: (p) => {
          const d = get().draft
          const existing = d?.lines.find((l) => l.productId === p.id)
          if (existing) {
            const qty = toDecimal(existing.quantity).plus(1).toString()
            get().updateLine(existing.key, { quantity: qty })
            return 'incremented'
          }
          patch((dr) => ({
            ...dr,
            lines: [
              ...dr.lines,
              {
                key: newKey(),
                productId: p.id,
                name: p.name,
                description: p.description,
                unit: p.unit,
                quantity: '1',
                unitPrice: p.unitPrice,
                discountType: 'percent',
                discountValue: '',
              },
            ],
          }))
          return 'added'
        },
        addCustomLine: () => {
          const line = customLine()
          patch((d) => ({ ...d, lines: [...d.lines, line] }))
          return line.key
        },
        updateLine: (key, p) => patch((d) => ({ ...d, lines: d.lines.map((l) => (l.key === key ? { ...l, ...p } : l)) })),
        removeLine: (key) => patch((d) => ({ ...d, lines: d.lines.filter((l) => l.key !== key) })),
        setGlobalDiscount: (globalDiscountType, globalDiscountValue) => patch((d) => ({ ...d, globalDiscountType, globalDiscountValue })),
        setMeta: (m) => patch((d) => ({ ...d, ...m })),
      }
    },
    { name: 'cotiza.draft.v1' },
  ),
)

/** Totales del borrador, calculados con el motor central. */
export function useDraftTotals(draft: QuoteDraft | null) {
  return useMemo(
    () =>
      calculateTotals({
        lines: draft?.lines ?? [],
        globalDiscountType: draft?.globalDiscountType ?? 'percent',
        globalDiscountValue: draft?.globalDiscountValue ?? '',
        taxMode: draft?.taxMode ?? 'excluded',
        taxRate: draft?.taxRate ?? '18',
      }),
    [draft],
  )
}

/** Problemas que impiden emitir, en lenguaje natural. */
export function draftIssues(draft: QuoteDraft | null): { client?: string; items?: string; lines: Record<string, string> } {
  const lines: Record<string, string> = {}
  if (!draft) return { client: 'Elige un cliente.', items: 'Agrega al menos un producto.', lines }
  for (const l of draft.lines) {
    if (!l.name.trim()) lines[l.key] = 'Escribe qué estás cotizando.'
    else if (toDecimal(l.quantity).isZero()) lines[l.key] = 'La cantidad debe ser mayor que cero.'
    // En blanco no hay catálogo que ponga el precio: es fácil olvidarlo (0 escrito a propósito sí vale).
    else if (draft.manualClient && !l.unitPrice.trim()) lines[l.key] = 'Falta el precio de este ítem.'
  }
  return {
    client: hasClient(draft) ? undefined : draft.manualClient ? 'Revisa los datos de tu cliente.' : 'Elige para quién es la cotización.',
    items: draft.lines.length === 0 ? 'Agrega al menos un producto o servicio.' : undefined,
    lines,
  }
}

export const TAX_MODE_LABEL: Record<TaxMode, string> = {
  excluded: 'Precios sin IGV (se suma)',
  included: 'Precios con IGV incluido',
  none: 'Sin IGV',
}
