import { describe, expect, it } from 'vitest'
import { modelFromQuotation } from '@/features/quotations/documentModel'
import { DOCUMENT_COLORS, DOCUMENT_PALETTE, documentPalette, hexToRgb } from '@/lib/documentColors'
import type { QuotationRow } from '@/services/api'
import type { Company } from '@/types/domain'

/** Contraste WCAG 2.x entre dos colores hex. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = hexToRgb(hex).map((v) => {
      const c = v / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

describe('colores del documento', () => {
  it.each(DOCUMENT_COLORS)('%s: texto legible (≥ 4.5:1) sobre blanco y sobre su fondo suave', (c) => {
    const p = DOCUMENT_PALETTE[c]
    expect(contrast(p.main, '#FFFFFF')).toBeGreaterThanOrEqual(4.5)
    expect(contrast(p.main, p.soft)).toBeGreaterThanOrEqual(4.5)
  })

  it('datos antiguos o inválidos usan el morado', () => {
    expect(documentPalette(undefined)).toBe(DOCUMENT_PALETTE.violet)
    expect(documentPalette('fucsia')).toBe(DOCUMENT_PALETTE.violet)
    expect(documentPalette('green')).toBe(DOCUMENT_PALETTE.green)
  })
})

describe('color en el documento', () => {
  const company: Company = { id: 'c', tradeName: 'Inti', legalName: '', ruc: '', address: '', phone: '', email: '', logoDataUrl: null, bankInfo: '', brandColor: 'red' }
  const base = { id: 'q', number: 'COT-0001', issueDate: '2026-12-06', validUntil: '2026-12-21', currency: 'PEN', taxMode: 'excluded', taxRate: '18', items: [], itemsTotal: '0.00', globalDiscount: '0.00', subtotal: '0.00', tax: '0.00', total: '0.00', terms: '', paymentMethod: '', notes: '', clientName: 'Cliente' }

  it('una cotización emitida usa el color de su copia histórica, aunque el negocio lo cambie', () => {
    const issued = { ...base, snapshot: { templateVersion: 1, issuer: { ...company, brandColor: 'green' }, client: { kind: 'person', name: 'Cliente', documentNumber: '', phone: '', email: '', address: '', contactName: '' } } } as unknown as QuotationRow
    expect(modelFromQuotation(issued, company, undefined).issuer.brandColor).toBe('green')
  })

  it('un borrador usa el color actual del negocio', () => {
    const draft = { ...base, number: null, snapshot: null } as unknown as QuotationRow
    expect(modelFromQuotation(draft, company, undefined).issuer.brandColor).toBe('red')
  })
})
