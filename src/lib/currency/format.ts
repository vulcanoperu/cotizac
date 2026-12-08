import type { Currency } from '@/types/domain'
import { toDecimal } from './money'

export const CURRENCY_LABEL: Record<Currency, string> = {
  PEN: 'Soles (S/)',
  USD: 'Dólares (US$)',
}

export const CURRENCY_SYMBOL: Record<Currency, string> = {
  PEN: 'S/',
  USD: 'US$',
}

/**
 * Formatea un importe string con agrupación peruana: S/ 1,234.50
 * No convierte a number el valor completo: separa entero y decimales del string.
 */
export function formatMoney(amount: string, currency: Currency): string {
  return `${CURRENCY_SYMBOL[currency]} ${formatAmount(amount)}`
}

export function formatAmount(amount: string, decimals = 2): string {
  const fixed = toDecimal(amount).toFixed(decimals)
  const [int = '0', dec] = fixed.split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return dec !== undefined ? `${grouped}.${dec}` : grouped
}

/** Cantidad: muestra solo los decimales necesarios (2, 1.5, 0.125) */
export function formatQuantity(qty: string): string {
  const d = toDecimal(qty)
  return formatAmount(d.toString(), Math.max(0, Math.min(3, d.decimalPlaces())))
}

/** Precio unitario: 2 decimales, o hasta 4 si el precio los necesita (0.1250 → 0.125) */
export function formatPrice(price: string): string {
  const d = toDecimal(price)
  return formatAmount(d.toString(), Math.max(2, Math.min(4, d.decimalPlaces())))
}
