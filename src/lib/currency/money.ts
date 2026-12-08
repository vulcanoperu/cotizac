import Decimal from 'decimal.js'
import type { DiscountType, TaxMode } from '@/types/domain'

/**
 * Motor de cálculos comerciales — FUENTE ÚNICA DE VERDAD en el frontend.
 *
 * Reglas (documentadas en docs/architecture.md § Motor de cálculos):
 *  1. Toda aritmética usa decimal.js (nunca number).
 *  2. Redondeo HALF_UP a 2 decimales en cada importe de línea y en cada total.
 *  3. Bruto de línea   = round2(cantidad × precio unitario)
 *     Descuento línea  = % → round2(bruto × %/100) | monto → min(monto, bruto)
 *     Total línea      = bruto − descuento
 *  4. Suma de ítems − descuento general = importe base de cálculo (A)
 *  5. IGV:
 *     - excluded (precio sin IGV): subtotal = A; IGV = round2(A × tasa); total = A + IGV
 *     - included (precio con IGV): total = A; subtotal = round2(A / (1 + tasa)); IGV = total − subtotal
 *     - none (sin IGV):           subtotal = A; IGV = 0; total = A
 *  6. Los resultados se devuelven como string con 2 decimales.
 *
 * La misma fórmula se replicará en PostgreSQL (función RPC) en la Fase 3,
 * y la base de datos recalculará los importes antes de guardarlos.
 */

const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP })

export const MONEY_DECIMALS = 2
export const QUANTITY_DECIMALS = 3
export const PRICE_DECIMALS = 4

export interface LineInput {
  quantity: string
  unitPrice: string
  discountType: DiscountType
  discountValue: string
}

export interface LineResult {
  gross: string
  discount: string
  total: string
}

export interface TotalsInput {
  lines: LineInput[]
  globalDiscountType: DiscountType
  globalDiscountValue: string
  taxMode: TaxMode
  taxRate: string // porcentaje, ej. "18"
}

export interface TotalsResult {
  lines: LineResult[]
  itemsTotal: string
  globalDiscount: string
  subtotal: string
  tax: string
  total: string
}

/** Convierte texto del usuario a Decimal seguro (vacío/inválido → 0, negativos → 0). */
export function toDecimal(value: string | number | null | undefined): Decimal {
  if (value === null || value === undefined) return new D(0)
  const raw = String(value).trim().replace(/\s/g, '').replace(',', '.')
  if (raw === '' || raw === '.' || raw === '-') return new D(0)
  if (!/^-?\d*\.?\d*$/.test(raw)) return new D(0)
  const d = new D(raw)
  return d.isNegative() ? new D(0) : d
}

export function round2(d: Decimal): Decimal {
  return d.toDecimalPlaces(MONEY_DECIMALS, Decimal.ROUND_HALF_UP)
}

function fmt(d: Decimal): string {
  return round2(d).toFixed(MONEY_DECIMALS)
}

function clampPercent(d: Decimal): Decimal {
  return Decimal.min(d, new D(100))
}

export function calculateLine(line: LineInput): LineResult {
  const qty = toDecimal(line.quantity).toDecimalPlaces(QUANTITY_DECIMALS, Decimal.ROUND_HALF_UP)
  const price = toDecimal(line.unitPrice).toDecimalPlaces(PRICE_DECIMALS, Decimal.ROUND_HALF_UP)
  const gross = round2(qty.times(price))
  const discount = applyDiscount(gross, line.discountType, line.discountValue)
  return { gross: fmt(gross), discount: fmt(discount), total: fmt(gross.minus(discount)) }
}

function applyDiscount(base: Decimal, type: DiscountType, value: string): Decimal {
  const v = toDecimal(value)
  if (v.isZero()) return new D(0)
  if (type === 'percent') return round2(base.times(clampPercent(v)).dividedBy(100))
  return Decimal.min(round2(v), base)
}

export function calculateTotals(input: TotalsInput): TotalsResult {
  const lines = input.lines.map(calculateLine)
  const itemsTotal = lines.reduce((acc, l) => acc.plus(l.total), new D(0))
  const globalDiscount = applyDiscount(itemsTotal, input.globalDiscountType, input.globalDiscountValue)
  const base = itemsTotal.minus(globalDiscount)
  const rate = toDecimal(input.taxRate).dividedBy(100)

  let subtotal: Decimal
  let tax: Decimal
  let total: Decimal

  switch (input.taxMode) {
    case 'excluded':
      subtotal = base
      tax = round2(base.times(rate))
      total = subtotal.plus(tax)
      break
    case 'included':
      total = base
      subtotal = round2(base.dividedBy(rate.plus(1)))
      tax = total.minus(subtotal)
      break
    case 'none':
    default:
      subtotal = base
      tax = new D(0)
      total = base
  }

  return {
    lines,
    itemsTotal: fmt(itemsTotal),
    globalDiscount: fmt(globalDiscount),
    subtotal: fmt(subtotal),
    tax: fmt(tax),
    total: fmt(total),
  }
}

/** Suma importes string con precisión decimal. */
export function sumMoney(values: string[]): string {
  return fmt(values.reduce((acc, v) => acc.plus(toDecimal(v)), new D(0)))
}

export function isZeroMoney(value: string): boolean {
  return toDecimal(value).isZero()
}

/** Normaliza lo que el usuario escribe en un campo numérico (permite coma decimal). */
export function sanitizeDecimalInput(raw: string, maxDecimals: number): string {
  let v = raw.replace(',', '.').replace(/[^\d.]/g, '')
  const firstDot = v.indexOf('.')
  if (firstDot !== -1) {
    v = v.slice(0, firstDot + 1) + v.slice(firstDot + 1).replace(/\./g, '')
    const [int, dec = ''] = v.split('.')
    v = `${int}.${dec.slice(0, maxDecimals)}`
  }
  return v
}
