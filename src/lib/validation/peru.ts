/**
 * Validaciones de documentos peruanos.
 * DNI: 8 dígitos.
 * RUC: 11 dígitos, prefijo 10/15/16/17/20 y dígito verificador módulo 11 (SUNAT).
 */

const RUC_WEIGHTS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
const RUC_PREFIXES = ['10', '15', '16', '17', '20']

export function rucCheckDigit(first10: string): number {
  const sum = first10.split('').reduce((acc, ch, i) => acc + Number(ch) * (RUC_WEIGHTS[i] ?? 0), 0)
  const r = 11 - (sum % 11)
  return r === 10 ? 0 : r === 11 ? 1 : r
}

export function isValidRuc(value: string): boolean {
  if (!/^\d{11}$/.test(value)) return false
  if (!RUC_PREFIXES.includes(value.slice(0, 2))) return false
  return rucCheckDigit(value.slice(0, 10)) === Number(value[10])
}

export function isValidDni(value: string): boolean {
  return /^\d{8}$/.test(value)
}

export type DocumentType = 'dni' | 'ruc'

/** Cantidad exacta de números de cada documento. */
export const DOCUMENT_LENGTH: Record<DocumentType, number> = { dni: 8, ruc: 11 }
export const DOCUMENT_LABEL: Record<DocumentType, string> = { dni: 'DNI', ruc: 'RUC' }

/** Tipo de un número ya guardado (11 números = RUC; lo demás, DNI). */
export function documentTypeOf(value: string): DocumentType {
  return value.length === 11 ? 'ruc' : 'dni'
}

/**
 * Mensaje si el número no sirve para ese documento ('' = vacío o válido).
 * DNI: exactamente 8 números. RUC: exactamente 11 números y válido para SUNAT.
 */
export function documentNumberError(type: DocumentType, value: string): string | undefined {
  if (!value) return undefined
  const label = DOCUMENT_LABEL[type]
  const length = DOCUMENT_LENGTH[type]
  if (!/^\d+$/.test(value)) return `El ${label} solo lleva números.`
  if (value.length !== length) {
    const typed = value.length === 1 ? '1 número' : `${value.length} números`
    return `El ${label} debe tener exactamente ${length} números (escribiste ${typed}).`
  }
  if (type === 'ruc' && !isValidRuc(value)) return 'Revisa el RUC: estos 11 números no forman un RUC válido.'
  return undefined
}

/** Teléfono peruano: celular 9 dígitos que empieza en 9, o fijo con código de área. Acepta +51. */
export function normalizePhone(value: string): string {
  return value.replace(/[^\d+]/g, '')
}

export function isValidPeruPhone(value: string): boolean {
  const digits = normalizePhone(value).replace(/^\+?51/, '')
  return /^9\d{8}$/.test(digits) || /^0?\d{7,8}$/.test(digits)
}

/** Número para enlaces wa.me (solo celulares). Devuelve null si no es celular válido. */
export function toWhatsAppNumber(value: string): string | null {
  const digits = normalizePhone(value).replace(/^\+/, '').replace(/^51/, '')
  return /^9\d{8}$/.test(digits) ? `51${digits}` : null
}

export function formatPhone(value: string): string {
  const digits = normalizePhone(value).replace(/^\+?51/, '')
  if (/^9\d{8}$/.test(digits)) return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`
  return value
}

/** Para pruebas: completa un RUC con dígito verificador válido. */
export function demoRuc(first10: string): string {
  return `${first10}${rucCheckDigit(first10)}`
}
