// @vitest-environment node
/**
 * Cotización en blanco (D-35, migración 20261222000000): el cliente va escrito a mano,
 * no se registra, y todo lo demás (cálculo, numeración, copia histórica) es igual.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, pgError, type TestDb } from './harness'

let db: TestDb
let A: { userId: string; companyId: string }
let B: { userId: string; companyId: string }
let clientA: string
let legacyId: string

const manual = { name: '  Rosa Pérez ', documentNumber: '45678912', phone: '987654321', email: '', address: 'Jr. Lima 1' }
const draft = (over: Record<string, unknown> = {}) => ({
  quotationId: null,
  clientId: null,
  manualClient: manual,
  currency: 'PEN',
  taxMode: 'excluded',
  taxRate: '18',
  lines: [{ productId: null, name: 'Pintado', description: '', unit: 'Unidad', quantity: '2', unitPrice: '50', discountType: 'percent', discountValue: '' }],
  globalDiscountType: 'percent',
  globalDiscountValue: '',
  issueDate: '2026-12-22',
  validUntil: '2027-01-06',
  terms: '',
  paymentMethod: '',
  notes: '',
  ...over,
})
const rpc = async (sql: string, params: unknown[], userId = A.userId) => (await db.as(userId, async () => (await db.pg.query<{ r: string }>(sql, params)).rows))[0]!.r
const issue = (over = {}, userId = A.userId) => rpc(`select issue_quotation($1::jsonb) as r`, [JSON.stringify(draft(over))], userId)
const row = async (id: string) =>
  (await db.admin<{ client_id: string | null; client_data: Record<string, string> | null; client_name: string; status: string; total: string; snapshot: { client: Record<string, string>; issuer: object } | null }>(`select client_id, client_data, client_name, status, total::text, snapshot from quotations where id = $1`, [id]))[0]!

beforeAll(async () => {
  db = await createTestDb({ until: '20261222000000' })
  A = await db.signUp('ana@negocio-a.pe', 'Ana')
  B = await db.signUp('beto@negocio-b.pe', 'Beto')
  const [c] = await db.admin<{ id: string }>(`insert into clients (company_id, kind, name) values ($1, 'person', 'Lucía') returning id`, [A.companyId])
  clientA = c!.id
  legacyId = await issue({ clientId: clientA, manualClient: undefined })
  await db.migrateRest()
})

describe('cotización en blanco', () => {
  it('se emite sin registrar al cliente: recalcula y guarda la copia histórica', async () => {
    const q = await row(await issue())
    const client = { kind: 'person', name: 'Rosa Pérez', documentNumber: '45678912', phone: '987654321', email: '', address: 'Jr. Lima 1', contactName: '' }
    expect(q).toMatchObject({ client_id: null, client_name: 'Rosa Pérez', client_data: client, status: 'issued', total: '118.00' })
    expect(q.snapshot!.client).toEqual(client)
    expect(q.snapshot!.issuer).toHaveProperty('tradeName')
    expect(await db.admin(`select 1 from clients where company_id = $1`, [A.companyId])).toHaveLength(1)
  })

  it('con RUC se guarda como empresa', async () => {
    expect((await row(await issue({ manualClient: { name: 'Andes SAC', documentNumber: '20601030013' } }))).client_data).toMatchObject({ kind: 'company', phone: '' })
  })

  it('exige nombre y un documento de 8 u 11 números', async () => {
    for (const bad of [{ name: '  ' }, {}, { name: 'x'.repeat(201) }, { name: 'Rosa', documentNumber: '123' }, { name: 'Rosa', documentNumber: 'ABCDEFGH' }])
      expect(await pgError(issue({ manualClient: bad }))).toContain('invalid_client')
    expect(await pgError(issue({ manualClient: null }))).toContain('invalid_client')
  })

  it('borrador, edición y duplicado conservan al cliente escrito a mano', async () => {
    const id = await rpc(`select save_quotation_draft($1::jsonb) as r`, [JSON.stringify(draft())])
    expect(await row(id)).toMatchObject({ status: 'draft', client_name: 'Rosa Pérez', snapshot: null })
    await issue({ quotationId: id })
    await rpc(`select update_issued_quotation($1, $2::jsonb) as r`, [id, JSON.stringify(draft({ manualClient: { name: 'Rosa P. Ríos' } }))])
    expect((await row(id)).snapshot!.client).toMatchObject({ name: 'Rosa P. Ríos', documentNumber: '' })
    const copy = await rpc(`select duplicate_quotation($1) as r`, [id])
    expect(await row(copy)).toMatchObject({ status: 'draft', client_id: null, client_name: 'Rosa P. Ríos', client_data: { name: 'Rosa P. Ríos' } })
  })

  it('se puede pasar de cliente escrito a mano a uno registrado', async () => {
    const id = await rpc(`select save_quotation_draft($1::jsonb) as r`, [JSON.stringify(draft())])
    await issue({ quotationId: id, clientId: clientA, manualClient: null })
    expect(await row(id)).toMatchObject({ client_id: clientA, client_data: null, client_name: 'Lucía' })
  })

  it('las cotizaciones con cliente registrado siguen igual (antes y después de la migración)', async () => {
    expect(await row(legacyId)).toMatchObject({ client_id: clientA, client_data: null })
    const q = await row(await issue({ clientId: clientA, manualClient: undefined }))
    expect(q).toMatchObject({ client_id: clientA, client_data: null })
    expect(q.snapshot!.client).toMatchObject({ name: 'Lucía' })
    expect((await row(await rpc(`select duplicate_quotation($1) as r`, [legacyId]))).client_id).toBe(clientA)
  })

  it('siempre hay un cliente y solo uno; otro negocio no la ve ni la edita', async () => {
    const id = await issue()
    expect(await pgError(db.admin(`update quotations set client_data = null where id = $1`, [id]))).toContain('quotations_one_client')
    expect(await db.as(B.userId, async () => (await db.pg.query(`select 1 from quotations where id = $1`, [id])).rows)).toHaveLength(0)
    expect(await pgError(rpc(`select update_issued_quotation($1, $2::jsonb) as r`, [id, JSON.stringify(draft())], B.userId))).toContain('not_found')
    expect(await pgError(db.as(A.userId, () => db.pg.query(`update quotations set client_data = '{}' where id = $1`, [id])))).toMatch(/permission denied/)
    expect(await pgError(db.as(null, () => db.pg.query(`select issue_quotation('{}'::jsonb)`)))).toMatch(/permission denied/)
  })

  it('la migración se puede ejecutar dos veces', async () => {
    const id = await issue()
    await db.pg.exec(readFileSync(join(process.cwd(), 'supabase/migrations/20261222000000_blank_quotations.sql'), 'utf8'))
    expect((await row(id)).client_name).toBe('Rosa Pérez')
    expect((await row(await issue())).status).toBe('issued')
  })
})
