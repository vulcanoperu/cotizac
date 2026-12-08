// @vitest-environment node
/**
 * Editar y eliminar cotizaciones emitidas (migración 20261206000500).
 * Reglas: editar conserva el número, recalcula, actualiza la copia histórica y vuelve
 * a "Emitida"; eliminar ajusta la numeración (la próxima usa el siguiente al más alto
 * que quede); nada de esto devuelve ni consume cupo; aislamiento entre negocios.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { calculateTotals, type LineInput } from '@/lib/currency/money'
import { createTestDb, pgError, type TestDb } from './harness'

let db: TestDb
let A: { userId: string; companyId: string }
let B: { userId: string; companyId: string }
let clientA: string
let otherClientA: string
let legacyId: string

const line = (name: string, quantity: string, unitPrice: string) => ({
  productId: null,
  name,
  description: '',
  unit: 'unidad',
  quantity,
  unitPrice,
  discountType: 'percent',
  discountValue: '',
})

const draft = (over: Record<string, unknown> = {}) => ({
  quotationId: null as string | null,
  clientId: clientA,
  currency: 'PEN',
  taxMode: 'excluded',
  taxRate: '18',
  lines: [line('Banner', '2', '50')],
  globalDiscountType: 'percent',
  globalDiscountValue: '',
  issueDate: '2026-12-06',
  validUntil: '2026-12-21',
  terms: '',
  paymentMethod: '',
  notes: '',
  ...over,
})

const asUser = async <T = Record<string, unknown>,>(userId: string, sql: string, params: unknown[] = []) =>
  db.as(userId, async () => (await db.pg.query<T>(sql, params)).rows)
const one = async <T = Record<string, unknown>,>(sql: string, params: unknown[] = []) => (await asUser<T>(A.userId, sql, params))[0]!

const issue = async (over: Record<string, unknown> = {}) => (await one<{ id: string }>(`select issue_quotation($1::jsonb) as id`, [JSON.stringify(draft(over))])).id
const edit = async (id: string, over: Record<string, unknown> = {}, userId = A.userId) =>
  (await asUser<{ id: string }>(userId, `select update_issued_quotation($1, $2::jsonb) as id`, [id, JSON.stringify(draft(over))]))[0]!.id
const remove = async (id: string, userId = A.userId) =>
  (await asUser<{ r: { deletedNumber: string | null; nextNumber: string } }>(userId, `select delete_quotation($1) as r`, [id]))[0]!.r
const numberOf = async (id: string) => (await db.admin<{ number: string; number_seq: number }>(`select number, number_seq from quotations where id = $1`, [id]))[0]
const usage = async () => Number((await one<{ n: string }>(`select get_plan_usage() ->> 'quotesThisMonth' as n`)).n)

beforeAll(async () => {
  // Una cotización emitida ANTES de la migración, para probar la conversión del correlativo.
  db = await createTestDb({ until: '20261206000500' })
  A = await db.signUp('ana@negocio-a.pe', 'Ana')
  B = await db.signUp('beto@negocio-b.pe', 'Beto')
  clientA = (await one<{ id: string }>(`insert into clients (company_id, kind, name, document_number) values ($1, 'person', 'Lucía Flores', '45678912') returning id`, [A.companyId])).id
  otherClientA = (await one<{ id: string }>(`insert into clients (company_id, kind, name, document_number) values ($1, 'company', 'Constructora Andina', '20601234561') returning id`, [A.companyId])).id
  legacyId = await issue()
  await db.migrateRest()
})

describe('conversión', () => {
  it('las cotizaciones emitidas antes reciben su correlativo', async () => {
    expect(await numberOf(legacyId)).toEqual({ number: 'COT-0001', number_seq: 1 })
  })

  it('la siguiente emitida continúa la numeración y guarda su correlativo', async () => {
    const id = await issue()
    expect(await numberOf(id)).toEqual({ number: 'COT-0002', number_seq: 2 })
  })
})

describe('editar una cotización emitida', () => {
  it('conserva el número, recalcula, actualiza la copia, vuelve a "Emitida" y registra "Editada"', async () => {
    const id = await issue()
    const before = await numberOf(id)
    await one(`select change_quotation_status($1, 'sent')`, [id])
    const used = await usage()

    const lines = [line('Banner', '3', '50'), line('Instalación', '1', '80.50')]
    expect(await edit(id, { clientId: otherClientA, lines, notes: 'Versión corregida' })).toBe(id)

    const q = await one<{ number: string; status: string; total: string; notes: string; client_name: string; snapshot: { client: { name: string } } }>(
      `select number, status, total::text, notes, client_name, snapshot from quotations where id = $1`,
      [id],
    )
    const expected = calculateTotals({ lines: lines as LineInput[], globalDiscountType: 'percent', globalDiscountValue: '', taxMode: 'excluded', taxRate: '18' })
    expect(q).toMatchObject({ number: before!.number, status: 'issued', total: expected.total, notes: 'Versión corregida', client_name: 'Constructora Andina' })
    expect(q.snapshot.client.name).toBe('Constructora Andina')
    const items = await asUser<{ name: string }>(A.userId, `select name from quotation_items where quotation_id = $1 order by position`, [id])
    expect(items.map((i) => i.name)).toEqual(['Banner', 'Instalación'])
    const history = await asUser<{ status: string }>(A.userId, `select status from quotation_status_history where quotation_id = $1 order by changed_at`, [id])
    expect(history.map((h) => h.status)).toEqual(['draft', 'issued', 'sent', 'edited'])
    // Editar no consume cupo del mes.
    expect(await usage()).toBe(used)
  })

  it('no edita borradores, ni sin ítems, ni con fechas incoherentes (y no deja cambios a medias)', async () => {
    const draftId = (await one<{ id: string }>(`select save_quotation_draft($1::jsonb) as id`, [JSON.stringify(draft())])).id
    expect(await pgError(edit(draftId))).toContain('not_issued')

    const id = await issue()
    expect(await pgError(edit(id, { lines: [] }))).toContain('empty_quotation')
    expect(await pgError(edit(id, { validUntil: '2026-12-01' }))).toContain('invalid_dates')
    const items = await asUser(A.userId, `select 1 from quotation_items where quotation_id = $1`, [id])
    expect(items).toHaveLength(1)
  })

  it('los borradores siguen sin poder sobrescribir una emitida', async () => {
    const id = await issue()
    expect(await pgError(one(`select save_quotation_draft($1::jsonb)`, [JSON.stringify(draft({ quotationId: id }))]))).toContain('already_issued')
  })

  it('otro negocio no puede editar ni eliminar mis cotizaciones', async () => {
    const id = await issue()
    expect(await pgError(edit(id, {}, B.userId))).toMatch(/not_found|invalid_client/)
    expect(await pgError(remove(id, B.userId))).toContain('not_found')
    expect(await numberOf(id)).toBeTruthy()
  })

  it('con la suscripción vencida no se puede editar', async () => {
    const id = await issue()
    await db.admin(`update subscriptions set current_period_end = now() - interval '1 day' where company_id = $1`, [A.companyId])
    try {
      expect(await pgError(edit(id))).toContain('subscription_expired')
    } finally {
      await db.admin(`update subscriptions set current_period_end = now() + interval '30 days' where company_id = $1`, [A.companyId])
    }
  })
})

describe('eliminar y numeración', () => {
  it('eliminar la última libera su número para la siguiente; una anterior deja el hueco', async () => {
    // Empieza limpio para leer la numeración con claridad.
    // (como administrador: las ya enviadas no se pueden eliminar, solo archivar)
    await db.admin(`delete from quotations where company_id = $1`, [A.companyId])
    await db.admin(`update quotation_counters set next_number = 1 where company_id = $1`, [A.companyId])
    const n1 = await issue()
    const n2 = await issue()
    const n3 = await issue()
    expect((await numberOf(n3))!.number).toBe('COT-0003')

    // La última: su número se vuelve a usar.
    expect(await remove(n3)).toEqual({ deletedNumber: 'COT-0003', nextNumber: 'COT-0003' })
    const again = await issue()
    expect((await numberOf(again))!.number).toBe('COT-0003')

    // Una anterior: las demás conservan su número; la próxima sigue después de la más alta.
    expect(await remove(n2)).toEqual({ deletedNumber: 'COT-0002', nextNumber: 'COT-0004' })
    expect((await numberOf(n1))!.number).toBe('COT-0001')
    expect((await numberOf(again))!.number).toBe('COT-0003')

    // Si después se elimina la más alta, el hueco de abajo también se recupera.
    expect(await remove(again)).toEqual({ deletedNumber: 'COT-0003', nextNumber: 'COT-0002' })
    expect((await numberOf(await issue()))!.number).toBe('COT-0002')
  })

  it('eliminar no devuelve el cupo del mes y borra ítems e historial', async () => {
    const id = await issue()
    const used = await usage()
    await remove(id)
    expect(await usage()).toBe(used)
    expect(await db.admin(`select 1 from quotation_items where quotation_id = $1`, [id])).toHaveLength(0)
    expect(await db.admin(`select 1 from quotation_status_history where quotation_id = $1`, [id])).toHaveLength(0)
  })

  it('eliminar un borrador no cambia la numeración', async () => {
    const last = await issue()
    const lastNumber = (await numberOf(last))!.number
    const draftId = (await one<{ id: string }>(`select save_quotation_draft($1::jsonb) as id`, [JSON.stringify(draft())])).id
    const r = await remove(draftId)
    expect(r.deletedNumber).toBeNull()
    expect(r.nextNumber).toBe(`COT-${String(Number(lastNumber.slice(4)) + 1).padStart(4, '0')}`)
  })

  it('una copia de una cotización eliminada se conserva (sin el enlace al original)', async () => {
    const id = await issue()
    const copy = (await one<{ id: string }>(`select duplicate_quotation($1) as id`, [id])).id
    await remove(id)
    expect(await db.admin(`select duplicated_from from quotations where id = $1`, [copy])).toEqual([{ duplicated_from: null }])
  })

  it('a partir de 10 000 el número no pierde dígitos', async () => {
    await db.admin(`update quotation_counters set next_number = 10000 where company_id = $1`, [A.companyId])
    const id = await issue()
    expect(await numberOf(id)).toEqual({ number: 'COT-10000', number_seq: 10000 })
  })

  it('sin sesión no se puede eliminar ni editar', async () => {
    const id = await issue()
    expect(await pgError(db.as(null, () => db.pg.query(`select delete_quotation($1)`, [id])))).toMatch(/permission denied/)
    expect(await pgError(db.as(null, () => db.pg.query(`select update_issued_quotation($1, '{}'::jsonb)`, [id])))).toMatch(/permission denied/)
  })
})
