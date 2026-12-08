import { describe, expect, it } from 'vitest'
import { calculateLine, calculateTotals, sanitizeDecimalInput, sumMoney, toDecimal, type LineInput } from '@/lib/currency/money'
import { formatAmount, formatMoney, formatPrice, formatQuantity } from '@/lib/currency/format'

const line = (quantity: string, unitPrice: string, discountValue = '', discountType: 'percent' | 'amount' = 'percent'): LineInput => ({
  quantity,
  unitPrice,
  discountType,
  discountValue,
})

describe('calculateLine', () => {
  it('multiplica cantidad por precio con 2 decimales', () => {
    expect(calculateLine(line('3', '85.00'))).toEqual({ gross: '255.00', discount: '0.00', total: '255.00' })
  })

  it('evita errores de punto flotante (0.1 × 3 = 0.30, no 0.30000000000000004)', () => {
    expect(calculateLine(line('3', '0.10')).total).toBe('0.30')
    expect(calculateLine(line('1', '0.1')).total).toBe('0.10')
  })

  it('soporta cantidades decimales', () => {
    expect(calculateLine(line('2.5', '38.00')).total).toBe('95.00')
    expect(calculateLine(line('0.125', '45')).total).toBe('5.63') // 5.625 → HALF_UP
    expect(calculateLine(line('1.333', '3')).total).toBe('4.00') // 3.999 → 4.00
  })

  it('aplica descuento porcentual con redondeo HALF_UP', () => {
    expect(calculateLine(line('50', '28.50', '10'))).toEqual({ gross: '1425.00', discount: '142.50', total: '1282.50' })
    expect(calculateLine(line('1', '10.05', '50')).discount).toBe('5.03') // 5.025 → 5.03
  })

  it('aplica descuento por monto sin superar el importe', () => {
    expect(calculateLine(line('2', '100', '30', 'amount')).total).toBe('170.00')
    expect(calculateLine(line('1', '50', '80', 'amount'))).toEqual({ gross: '50.00', discount: '50.00', total: '0.00' })
  })

  it('limita el porcentaje a 100%', () => {
    expect(calculateLine(line('1', '50', '150')).total).toBe('0.00')
  })

  it('trata vacíos, negativos y textos inválidos como cero', () => {
    expect(calculateLine(line('', '10')).total).toBe('0.00')
    expect(calculateLine(line('-2', '10')).total).toBe('0.00')
    expect(calculateLine(line('abc', '10')).total).toBe('0.00')
  })

  it('acepta coma decimal', () => {
    expect(toDecimal('12,5').toString()).toBe('12.5')
  })

  it('redondea precios con más de 4 decimales y cantidades con más de 3', () => {
    expect(calculateLine(line('1', '0.12345')).total).toBe('0.12') // 0.1235 → 0.12
    expect(calculateLine(line('1.0005', '100')).total).toBe('100.10') // qty 1.001
  })
})

describe('calculateTotals — IGV', () => {
  const base = { globalDiscountType: 'percent' as const, globalDiscountValue: '', taxRate: '18' }

  it('IGV agregado: precios sin IGV, se suma al final', () => {
    const r = calculateTotals({ ...base, taxMode: 'excluded', lines: [line('6', '95'), line('1', '250')] })
    expect(r).toMatchObject({ itemsTotal: '820.00', subtotal: '820.00', tax: '147.60', total: '967.60' })
  })

  it('IGV incluido: el total es la suma; se desglosa base e IGV', () => {
    const r = calculateTotals({ ...base, taxMode: 'included', lines: [line('1', '118')] })
    expect(r).toMatchObject({ subtotal: '100.00', tax: '18.00', total: '118.00' })
  })

  it('IGV incluido con redondeo: subtotal + IGV = total exacto', () => {
    const r = calculateTotals({ ...base, taxMode: 'included', lines: [line('30', '28.50'), line('30', '18.90')] })
    expect(r.total).toBe('1422.00')
    expect(r.subtotal).toBe('1205.08') // 1422 / 1.18 = 1205.0847...
    expect(r.tax).toBe('216.92')
    expect(toDecimal(r.subtotal).plus(r.tax).toFixed(2)).toBe(r.total)
  })

  it('sin IGV: impuesto cero', () => {
    const r = calculateTotals({ ...base, taxMode: 'none', lines: [line('6', '60')] })
    expect(r).toMatchObject({ subtotal: '360.00', tax: '0.00', total: '360.00' })
  })

  it('tasa configurable (p. ej. 10%)', () => {
    const r = calculateTotals({ ...base, taxRate: '10', taxMode: 'excluded', lines: [line('1', '200')] })
    expect(r).toMatchObject({ tax: '20.00', total: '220.00' })
  })

  it('redondeo del IGV HALF_UP', () => {
    // 0.25 × 18% = 0.045 → 0.05
    const r = calculateTotals({ ...base, taxMode: 'excluded', lines: [line('1', '0.25')] })
    expect(r.tax).toBe('0.05')
  })
})

describe('calculateTotals — descuentos', () => {
  it('descuento general porcentual antes del IGV', () => {
    const r = calculateTotals({ globalDiscountType: 'percent', globalDiscountValue: '10', taxMode: 'excluded', taxRate: '18', lines: [line('1', '350'), line('1', '900')] })
    expect(r).toMatchObject({ itemsTotal: '1250.00', globalDiscount: '125.00', subtotal: '1125.00', tax: '202.50', total: '1327.50' })
  })

  it('descuento general por monto no supera la suma', () => {
    const r = calculateTotals({ globalDiscountType: 'amount', globalDiscountValue: '5000', taxMode: 'excluded', taxRate: '18', lines: [line('1', '100')] })
    expect(r).toMatchObject({ globalDiscount: '100.00', total: '0.00' })
  })

  it('descuento de línea + descuento general + IGV incluido', () => {
    const r = calculateTotals({ globalDiscountType: 'percent', globalDiscountValue: '5', taxMode: 'included', taxRate: '18', lines: [line('10', '11.80', '10')] })
    // línea: 118.00 − 11.80 = 106.20; general 5% = 5.31 → 100.89; base = 85.50, IGV = 15.39
    expect(r).toMatchObject({ itemsTotal: '106.20', globalDiscount: '5.31', total: '100.89', subtotal: '85.50', tax: '15.39' })
  })

  it('precios modificados: recalcula con el precio editado', () => {
    const before = calculateTotals({ globalDiscountType: 'percent', globalDiscountValue: '', taxMode: 'excluded', taxRate: '18', lines: [line('2', '85')] })
    const after = calculateTotals({ globalDiscountType: 'percent', globalDiscountValue: '', taxMode: 'excluded', taxRate: '18', lines: [line('2', '79.90')] })
    expect(before.total).toBe('200.60')
    expect(after.total).toBe('188.56') // 159.80 + 28.764→28.76
  })

  it('cotización vacía da cero', () => {
    const r = calculateTotals({ globalDiscountType: 'percent', globalDiscountValue: '', taxMode: 'excluded', taxRate: '18', lines: [] })
    expect(r.total).toBe('0.00')
  })
})

describe('monedas y formato', () => {
  it('formatea soles y dólares sin mezclarlos', () => {
    expect(formatMoney('1234.5', 'PEN')).toBe('S/ 1,234.50')
    expect(formatMoney('650', 'USD')).toBe('US$ 650.00')
  })

  it('agrupa miles y conserva exactitud en importes grandes', () => {
    expect(formatAmount('9999999.99')).toBe('9,999,999.99')
    expect(sumMoney(['0.10', '0.20'])).toBe('0.30')
    expect(sumMoney(['9007199254740993.01', '0.01'])).toBe('9007199254740993.02')
  })

  it('formatea cantidades y precios con los decimales necesarios', () => {
    expect(formatQuantity('2')).toBe('2')
    expect(formatQuantity('1.5')).toBe('1.5')
    expect(formatPrice('85')).toBe('85.00')
    expect(formatPrice('0.125')).toBe('0.125')
  })

  it('sanea la entrada numérica del usuario', () => {
    expect(sanitizeDecimalInput('12,345', 2)).toBe('12.34')
    expect(sanitizeDecimalInput('1.2.3', 2)).toBe('1.23')
    expect(sanitizeDecimalInput('S/ 25.5', 2)).toBe('25.5')
    expect(sanitizeDecimalInput('-5', 2)).toBe('5')
  })
})
