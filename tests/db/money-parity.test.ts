// @vitest-environment node
/**
 * Paridad del motor de cálculos: la función SQL `private.calculate_totals`
 * debe dar EXACTAMENTE los mismos importes que `calculateTotals` (money.ts)
 * para miles de combinaciones, incluidos valores raros escritos por el usuario.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { calculateTotals, type TotalsInput } from '@/lib/currency/money'
import type { DiscountType, TaxMode } from '@/types/domain'
import { createTestDb, type TestDb } from './harness'

let db: TestDb

beforeAll(async () => {
  db = await createTestDb()
})

/** Generador pseudoaleatorio determinista (mulberry32) para que la prueba sea reproducible. */
function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const RAW_VALUES = ['', '0', '.', '-', '-5', 'abc', '1,5', ' 2 ', '0.005', '0.015', '100', '150', '99.995', '1e3', '12.3456789']

function randomNumberText(r: () => number, maxInt: number, decimals: number): string {
  if (r() < 0.08) return RAW_VALUES[Math.floor(r() * RAW_VALUES.length)]!
  const int = Math.floor(r() * maxInt)
  const dec = Math.floor(r() * 10 ** decimals)
    .toString()
    .padStart(decimals, '0')
  return decimals ? `${int}.${dec}` : String(int)
}

function randomCase(r: () => number): TotalsInput {
  const n = Math.floor(r() * 6)
  const dt = (): DiscountType => (r() < 0.5 ? 'percent' : 'amount')
  const modes: TaxMode[] = ['excluded', 'included', 'none']
  return {
    lines: Array.from({ length: n }, () => ({
      quantity: randomNumberText(r, 50, Math.floor(r() * 4)),
      unitPrice: randomNumberText(r, 5000, Math.floor(r() * 5)),
      discountType: dt(),
      discountValue: r() < 0.5 ? '0' : randomNumberText(r, 120, Math.floor(r() * 3)),
    })),
    globalDiscountType: dt(),
    globalDiscountValue: r() < 0.5 ? '0' : randomNumberText(r, 300, 2),
    taxMode: modes[Math.floor(r() * 3)]!,
    taxRate: r() < 0.8 ? '18' : randomNumberText(r, 30, 2),
  }
}

describe('paridad SQL ↔ money.ts', () => {
  it('2 000 casos aleatorios dan los mismos importes', async () => {
    const r = rng(20261206)
    for (let i = 0; i < 2000; i++) {
      const input = randomCase(r)
      const [row] = await db.admin<{ t: Record<string, unknown> }>(`select private.calculate_totals($1::jsonb, $2, $3, $4, $5) as t`, [
        JSON.stringify(input.lines),
        input.globalDiscountType,
        input.globalDiscountValue,
        input.taxMode,
        input.taxRate,
      ])
      expect(row!.t, JSON.stringify(input)).toEqual(calculateTotals(input))
    }
  })

  it('casos límite de redondeo HALF_UP', async () => {
    const cases: TotalsInput[] = [
      { lines: [{ quantity: '1', unitPrice: '0.005', discountType: 'percent', discountValue: '0' }], globalDiscountType: 'percent', globalDiscountValue: '0', taxMode: 'none', taxRate: '18' },
      { lines: [{ quantity: '3', unitPrice: '33.335', discountType: 'percent', discountValue: '12.5' }], globalDiscountType: 'amount', globalDiscountValue: '0.01', taxMode: 'included', taxRate: '18' },
      { lines: [{ quantity: '1', unitPrice: '118.59', discountType: 'amount', discountValue: '500' }], globalDiscountType: 'percent', globalDiscountValue: '150', taxMode: 'excluded', taxRate: '18' },
    ]
    for (const input of cases) {
      const [row] = await db.admin<{ t: Record<string, unknown> }>(`select private.calculate_totals($1::jsonb, $2, $3, $4, $5) as t`, [
        JSON.stringify(input.lines),
        input.globalDiscountType,
        input.globalDiscountValue,
        input.taxMode,
        input.taxRate,
      ])
      expect(row!.t).toEqual(calculateTotals(input))
    }
  })
})
