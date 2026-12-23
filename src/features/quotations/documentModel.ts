import { calculateTotals } from '@/lib/currency/money'
import type { Client, Company, Currency, QuotationSnapshot, QuoteDraft, TaxMode } from '@/types/domain'
import type { QuotationRow } from '@/services/api'
import { manualClientSnapshot } from './manualClient'

/**
 * Modelo único del documento de cotización. Lo usan la vista previa HTML
 * y el generador PDF, así ambos muestran EXACTAMENTE los mismos importes.
 */
export interface DocumentModel {
  number: string | null
  issueDate: string
  validUntil: string
  currency: Currency
  taxMode: TaxMode
  taxRate: string
  issuer: QuotationSnapshot['issuer']
  client: QuotationSnapshot['client']
  items: Array<{
    name: string
    description: string
    unit: string
    quantity: string
    unitPrice: string
    discount: string
    total: string
  }>
  itemsTotal: string
  globalDiscount: string
  subtotal: string
  tax: string
  total: string
  terms: string
  paymentMethod: string
  notes: string
}

export function issuerFromCompany(c: Company): QuotationSnapshot['issuer'] {
  return {
    tradeName: c.tradeName,
    legalName: c.legalName,
    ruc: c.ruc,
    address: c.address,
    phone: c.phone,
    email: c.email,
    logoDataUrl: c.logoDataUrl,
    bankInfo: c.bankInfo,
    brandColor: c.brandColor,
  }
}

export function clientSnapshot(c: Client): QuotationSnapshot['client'] {
  return {
    kind: c.kind,
    name: c.name,
    documentNumber: c.documentNumber,
    phone: c.phone,
    email: c.email,
    address: c.address,
    contactName: c.contactName,
  }
}

/** Desde una cotización guardada. Las emitidas usan su copia histórica (snapshot). */
export function modelFromQuotation(q: QuotationRow, fallbackIssuer: Company, fallbackClient: Client | undefined): DocumentModel {
  return {
    number: q.number,
    issueDate: q.issueDate,
    validUntil: q.validUntil,
    currency: q.currency,
    taxMode: q.taxMode,
    taxRate: q.taxRate,
    issuer: q.snapshot?.issuer ?? issuerFromCompany(fallbackIssuer),
    client: q.snapshot?.client ?? q.clientData ?? (fallbackClient ? clientSnapshot(fallbackClient) : { kind: 'person', name: q.clientName, documentNumber: '', phone: '', email: '', address: '', contactName: '' }),
    items: q.items.map((it) => ({
      name: it.name,
      description: it.description,
      unit: it.unit,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      discount: it.lineDiscount,
      total: it.lineTotal,
    })),
    itemsTotal: q.itemsTotal,
    globalDiscount: q.globalDiscount,
    subtotal: q.subtotal,
    tax: q.tax,
    total: q.total,
    terms: q.terms,
    paymentMethod: q.paymentMethod,
    notes: q.notes,
  }
}

/** Desde el borrador en curso (vista previa antes de emitir). */
export function modelFromDraft(d: QuoteDraft, company: Company, client: Client | undefined): DocumentModel {
  const lines = d.lines.filter((l) => l.name.trim())
  const t = calculateTotals({ lines, globalDiscountType: d.globalDiscountType, globalDiscountValue: d.globalDiscountValue, taxMode: d.taxMode, taxRate: d.taxRate })
  return {
    number: null,
    issueDate: d.issueDate,
    validUntil: d.validUntil,
    currency: d.currency,
    taxMode: d.taxMode,
    taxRate: d.taxRate,
    issuer: issuerFromCompany(company),
    client: d.manualClient ? manualClientSnapshot(d.manualClient) : client ? clientSnapshot(client) : { kind: 'person', name: 'Sin cliente', documentNumber: '', phone: '', email: '', address: '', contactName: '' },
    items: lines.map((l, i) => ({
      name: l.name,
      description: l.description,
      unit: l.unit,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      discount: t.lines[i]!.discount,
      total: t.lines[i]!.total,
    })),
    itemsTotal: t.itemsTotal,
    globalDiscount: t.globalDiscount,
    subtotal: t.subtotal,
    tax: t.tax,
    total: t.total,
    terms: d.terms,
    paymentMethod: d.paymentMethod,
    notes: d.notes,
  }
}

export function docLabel(kind: 'person' | 'company', documentNumber: string): string {
  if (!documentNumber) return ''
  return `${documentNumber.length === 11 ? 'RUC' : kind === 'company' ? 'RUC' : 'DNI'} ${documentNumber}`
}
