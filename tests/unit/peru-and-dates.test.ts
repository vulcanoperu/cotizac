import { describe, expect, it } from 'vitest'
import { addDays, inPeriod, limaDateKey, periodRange } from '@/lib/dates'
import { demoRuc, documentNumberError, documentTypeOf, isValidDni, isValidPeruPhone, isValidRuc, rucCheckDigit, toWhatsAppNumber } from '@/lib/validation/peru'
import { pdfText, quotationFileName } from '@/lib/pdf/quotationPdf'
import { safeReturn } from '@/utils/navigation'

describe('documentos peruanos', () => {
  it('DNI: exactamente 8 números', () => {
    expect(documentNumberError('dni', '')).toBeUndefined()
    expect(documentNumberError('dni', '45871236')).toBeUndefined()
    expect(documentNumberError('dni', '4587123')).toBe('El DNI debe tener exactamente 8 números (escribiste 7 números).')
    expect(documentNumberError('dni', '1')).toBe('El DNI debe tener exactamente 8 números (escribiste 1 número).')
    expect(documentNumberError('dni', '458712369')).toMatch(/exactamente 8 números/)
    expect(documentNumberError('dni', '4587123A')).toBe('El DNI solo lleva números.')
  })

  it('RUC: exactamente 11 números y válido para SUNAT', () => {
    expect(documentNumberError('ruc', '')).toBeUndefined()
    expect(documentNumberError('ruc', '20100070970')).toBeUndefined()
    expect(documentNumberError('ruc', '10407258555')).toBeUndefined()
    expect(documentNumberError('ruc', '2010007097')).toBe('El RUC debe tener exactamente 11 números (escribiste 10 números).')
    expect(documentNumberError('ruc', '45871236')).toMatch(/exactamente 11 números/)
    expect(documentNumberError('ruc', '20100070971')).toBe('Revisa el RUC: estos 11 números no forman un RUC válido.')
    expect(documentNumberError('ruc', '2010007097O')).toBe('El RUC solo lleva números.')
    expect(documentTypeOf('20100070970')).toBe('ruc')
    expect(documentTypeOf('45871236')).toBe('dni')
  })

  it('valida el dígito verificador del RUC', () => {
    // 20100070970: RUC público conocido con verificador correcto
    expect(rucCheckDigit('2010007097')).toBe(0)
    expect(isValidRuc('20100070970')).toBe(true)
    expect(isValidRuc('20100070971')).toBe(false)
    expect(isValidRuc('30100070970')).toBe(false) // prefijo inválido
    expect(isValidRuc('2010007097')).toBe(false)
    expect(isValidRuc(demoRuc('2060123456'))).toBe(true)
  })

  it('valida DNI de 8 dígitos', () => {
    expect(isValidDni('45678912')).toBe(true)
    expect(isValidDni('4567891')).toBe(false)
    expect(isValidDni('4567891a')).toBe(false)
  })

  it('valida teléfonos y arma enlaces de WhatsApp solo para celulares', () => {
    expect(isValidPeruPhone('987 654 321')).toBe(true)
    expect(isValidPeruPhone('+51 987654321')).toBe(true)
    expect(isValidPeruPhone('014567890')).toBe(true)
    expect(isValidPeruPhone('12')).toBe(false)
    expect(toWhatsAppNumber('987 654 321')).toBe('51987654321')
    expect(toWhatsAppNumber('014567890')).toBeNull()
  })
})

describe('fechas en hora de Lima', () => {
  it('usa la fecha de Lima aunque en UTC ya sea el día siguiente', () => {
    // 2026-12-01 03:00 UTC = 2026-11-30 22:00 en Lima
    expect(limaDateKey(new Date('2026-12-01T03:00:00Z'))).toBe('2026-11-30')
  })

  it('calcula períodos [desde, hasta)', () => {
    const now = new Date('2026-01-15T15:00:00Z')
    expect(periodRange('this-month', now)).toEqual({ from: '2026-01-01', to: '2026-02-01' })
    expect(periodRange('last-month', now)).toEqual({ from: '2025-12-01', to: '2026-01-01' })
    expect(periodRange('this-year', now)).toEqual({ from: '2026-01-01', to: '2027-01-01' })
    expect(periodRange('last-year', now)).toEqual({ from: '2025-01-01', to: '2026-01-01' })
    expect(inPeriod('2026-01-31', 'this-month', now)).toBe(true)
    expect(inPeriod('2026-02-01', 'this-month', now)).toBe(false)
  })

  it('suma días cruzando meses', () => {
    expect(addDays('2026-12-25', 15)).toBe('2027-01-09')
  })
})

describe('PDF y navegación', () => {
  it('normaliza caracteres fuera de Latin-1 para las fuentes estándar del PDF', () => {
    expect(pdfText('− 5 – “hola” …')).toBe('- 5 - "hola" ...')
    expect(pdfText('Niño · m² · 2 × 1')).toBe('Niño · m² · 2 × 1')
    expect(pdfText('emoji 😀')).toBe('emoji ??')
  })

  it('genera nombres de archivo identificables y seguros', () => {
    const name = quotationFileName({ number: 'COT-0012', client: { name: 'Constructora Los Andes S.A.C.' } } as never)
    expect(name).toBe('Cotizacion-COT-0012-Constructora-Los-Andes-S-A-C.pdf')
  })

  it('solo acepta destinos de regreso internos', () => {
    expect(safeReturn('/cotizaciones/rapida')).toBe('/cotizaciones/rapida')
    expect(safeReturn('//evil.com')).toBeNull()
    expect(safeReturn('https://evil.com')).toBeNull()
    expect(safeReturn(null)).toBeNull()
  })
})
