// @vitest-environment node
/**
 * Número inicial de la numeración (migración 20261206000700).
 * Reglas: se elige en Configuración; nunca por debajo del correlativo más alto + 1;
 * al eliminar, la numeración no baja del número inicial; aislamiento entre negocios.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, pgError, type TestDb } from './harness'

let db: TestDb
let A: { userId: string; companyId: string }
let B: { userId: string; companyId: string }
let clientA: string

const draft = () => ({
  quotationId: null,
  clientId: clientA,
  currency: 'PEN',
  taxMode: 'excluded',
  taxRate: '18',
  lines: [{ productId: null, name: 'Banner', description: '', unit: 'unidad', quantity: '1', unitPrice: '50', discountType: 'percent', discountValue: '' }],
  globalDiscountType: 'percent',
  globalDiscountValue: '',
  issueDate: '2026-12-06',
  validUntil: '2026-12-21',
  terms: '',
  paymentMethod: '',
  notes: '',
})

type Numbering = { nextNumber: number; startNumber: number; minNumber: number }
const asUser = async <T = Record<string, unknown>,>(userId: string, sql: string, params: unknown[] = []) =>
  db.as(userId, async () => (await db.pg.query<T>(sql, params)).rows)
const one = async <T = Record<string, unknown>,>(sql: string, params: unknown[] = [], userId = A.userId) => (await asUser<T>(userId, sql, params))[0]!

const numbering = async (userId = A.userId) => (await one<{ n: Numbering }>(`select get_quotation_numbering() as n`, [], userId)).n
const setStart = async (n: number, userId = A.userId) => (await one<{ n: Numbering }>(`select set_quotation_start_number($1) as n`, [n], userId)).n
const issue = async () => {
  const id = (await one<{ id: string }>(`select issue_quotation($1::jsonb) as id`, [JSON.stringify(draft())])).id
  return { id, number: (await db.admin<{ number: string }>(`select number from quotations where id = $1`, [id]))[0]!.number }
}
const remove = async (id: string) => (await one<{ r: { nextNumber: string } }>(`select delete_quotation($1) as r`, [id])).r

beforeAll(async () => {
  db = await createTestDb()
  A = await db.signUp('ana@negocio-a.pe', 'Ana')
  B = await db.signUp('beto@negocio-b.pe', 'Beto')
  clientA = (await one<{ id: string }>(`insert into clients (company_id, kind, name, document_number) values ($1, 'person', 'Lucía Flores', '45678912') returning id`, [A.companyId])).id
})

describe('número inicial', () => {
  it('un negocio nuevo empieza en 1', async () => {
    expect(await numbering()).toEqual({ nextNumber: 1, startNumber: 1, minNumber: 1 })
  })

  it('sin cotizaciones se puede empezar en cualquier número y la primera lo usa', async () => {
    expect(await setStart(250)).toEqual({ nextNumber: 250, startNumber: 250, minNumber: 1 })
    expect((await issue()).number).toBe('COT-0250')
    expect((await issue()).number).toBe('COT-0251')
    expect(await numbering()).toEqual({ nextNumber: 252, startNumber: 250, minNumber: 252 })
  })

  it('no puede ser menor que la última emitida + 1 (evita números repetidos)', async () => {
    expect(await pgError(setStart(251))).toContain('start_number_too_low')
    expect(await pgError(setStart(0))).toContain('invalid_start_number')
    expect(await pgError(setStart(1_000_000))).toContain('invalid_start_number')
    expect((await numbering()).nextNumber).toBe(252)
  })

  it('con cotizaciones emitidas puede saltar hacia adelante', async () => {
    await setStart(1000)
    const q = await issue()
    expect(q.number).toBe('COT-1000')
    // Eliminar la última vuelve a usar su número…
    expect((await remove(q.id)).nextNumber).toBe('COT-1000')
  })

  it('al eliminar, la numeración nunca baja del número inicial', async () => {
    // Quedan COT-0250 y COT-0251 (menores que el inicial 1000).
    const ids = await asUser<{ id: string; number: string }>(A.userId, `select id, number from quotations where number is not null order by number_seq desc`)
    expect(ids.map((r) => r.number)).toEqual(['COT-0251', 'COT-0250'])
    expect((await remove(ids[0]!.id)).nextNumber).toBe('COT-1000')
    expect((await issue()).number).toBe('COT-1000')
  })

  it('cada negocio tiene su propia numeración', async () => {
    expect(await numbering(B.userId)).toEqual({ nextNumber: 1, startNumber: 1, minNumber: 1 })
    await setStart(40, B.userId)
    expect((await numbering()).startNumber).toBe(1000)
  })

  it('sin sesión no se puede leer ni cambiar', async () => {
    expect(await pgError(db.as(null, () => db.pg.query(`select set_quotation_start_number(5)`)))).toMatch(/permission denied/)
    expect(await pgError(db.as(null, () => db.pg.query(`select get_quotation_numbering()`)))).toMatch(/permission denied/)
  })
})
