// @vitest-environment node
/**
 * Archivar cotizaciones (migración 20261206000600).
 * Reglas: se eliminan solo borradores y emitidas que nunca se enviaron; las que el
 * cliente ya recibió se archivan (conservan número e historial, se restauran);
 * una archivada no se modifica; archivar no toca el cupo; aislamiento entre negocios.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, pgError, type TestDb } from './harness'

let db: TestDb
let A: { userId: string; companyId: string }
let B: { userId: string; companyId: string }
let clientA: string

const draft = (over: Record<string, unknown> = {}) => ({
  quotationId: null as string | null,
  clientId: clientA,
  currency: 'PEN',
  taxMode: 'excluded',
  taxRate: '18',
  lines: [{ productId: null, name: 'Banner', description: '', unit: 'unidad', quantity: '2', unitPrice: '50', discountType: 'percent', discountValue: '' }],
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

const issue = async () => (await one<{ id: string }>(`select issue_quotation($1::jsonb) as id`, [JSON.stringify(draft())])).id
const saveDraft = async () => (await one<{ id: string }>(`select save_quotation_draft($1::jsonb) as id`, [JSON.stringify(draft())])).id
const setStatus = (id: string, status: string) => one(`select change_quotation_status($1, $2)`, [id, status])
const archive = (id: string, archived = true, userId = A.userId) => asUser(userId, `select set_quotation_archived($1, $2)`, [id, archived])
const remove = (id: string) => one(`select delete_quotation($1) as r`, [id])
const edit = (id: string) => one(`select update_issued_quotation($1, $2::jsonb)`, [id, JSON.stringify(draft({ notes: 'cambio' }))])
const row = async (id: string) =>
  (await db.admin<{ number: string; status: string; archived_at: string | null; notes: string }>(`select number, status, archived_at, notes from quotations where id = $1`, [id]))[0]
const usage = async () => Number((await one<{ n: string }>(`select get_plan_usage() ->> 'quotesThisMonth' as n`)).n)

beforeAll(async () => {
  db = await createTestDb()
  A = await db.signUp('ana@negocio-a.pe', 'Ana')
  B = await db.signUp('beto@negocio-b.pe', 'Beto')
  clientA = (await one<{ id: string }>(`insert into clients (company_id, kind, name, document_number) values ($1, 'person', 'Lucía Flores', '45678912') returning id`, [A.companyId])).id
})

describe('eliminar: solo borradores y emitidas sin enviar', () => {
  it('borradores y emitidas que nunca se enviaron se eliminan', async () => {
    await remove(await saveDraft())
    await remove(await issue())
  })

  it('las que el cliente ya recibió no se eliminan (enviada, aceptada, rechazada, vencida)', async () => {
    for (const status of ['sent', 'accepted', 'rejected', 'expired']) {
      const id = await issue()
      await setStatus(id, status)
      expect(await pgError(remove(id))).toContain('not_deletable')
      expect(await row(id)).toBeTruthy()
    }
  })

  it('una enviada que se editó (vuelve a "Emitida") tampoco se elimina', async () => {
    const id = await issue()
    await setStatus(id, 'sent')
    await edit(id)
    expect((await row(id))!.status).toBe('issued')
    expect(await pgError(remove(id))).toContain('not_deletable')
  })
})

describe('archivar', () => {
  it('archiva una enviada: conserva número y estado, y no toca el cupo', async () => {
    const id = await issue()
    await setStatus(id, 'accepted')
    const before = await row(id)
    const used = await usage()
    await archive(id)
    const after = await row(id)
    expect(after).toMatchObject({ number: before!.number, status: 'accepted' })
    expect(after!.archived_at).not.toBeNull()
    expect(await usage()).toBe(used)
    // Archivar dos veces no falla ni cambia la fecha.
    await archive(id)
    expect((await row(id))!.archived_at).toEqual(after!.archived_at)
  })

  it('una emitida que se envió y luego se editó también se archiva', async () => {
    const id = await issue()
    await setStatus(id, 'sent')
    await edit(id)
    await archive(id)
    expect((await row(id))!.archived_at).not.toBeNull()
  })

  it('borradores y emitidas sin enviar no se archivan (se eliminan)', async () => {
    expect(await pgError(archive(await saveDraft()))).toContain('not_archivable')
    expect(await pgError(archive(await issue()))).toContain('not_archivable')
  })

  it('una archivada no cambia de estado ni se edita ni se elimina; sí se duplica', async () => {
    const id = await issue()
    await setStatus(id, 'sent')
    await archive(id)
    expect(await pgError(setStatus(id, 'accepted'))).toContain('archived')
    expect(await pgError(edit(id))).toContain('archived')
    expect(await pgError(remove(id))).toContain('not_deletable')
    expect(await row(id)).toMatchObject({ status: 'sent', notes: '' })
    expect(await db.admin(`select 1 from quotation_items where quotation_id = $1`, [id])).toHaveLength(1)
    const copy = (await one<{ id: string }>(`select duplicate_quotation($1) as id`, [id])).id
    expect((await row(copy))!.status).toBe('draft')
  })

  it('restaurar la devuelve a la lista y vuelve a permitir cambios', async () => {
    const id = await issue()
    await setStatus(id, 'sent')
    await archive(id)
    await archive(id, false)
    expect((await row(id))!.archived_at).toBeNull()
    await setStatus(id, 'accepted')
    expect((await row(id))!.status).toBe('accepted')
  })

  it('eliminar el original de una copia archivada funciona (la copia pierde solo el enlace)', async () => {
    const original = await issue()
    const copy = (await one<{ id: string }>(`select duplicate_quotation($1) as id`, [original])).id
    await one(`select issue_quotation($1::jsonb)`, [JSON.stringify(draft({ quotationId: copy }))])
    await setStatus(copy, 'sent')
    await archive(copy)
    await remove(original)
    expect(await db.admin(`select duplicated_from, archived_at is not null as archived from quotations where id = $1`, [copy])).toEqual([{ duplicated_from: null, archived: true }])
  })

  it('el inicio cuenta solo las cotizaciones no archivadas', async () => {
    const count = async () => Number((await one<{ n: string }>(`select get_home_counts() ->> 'quotations' as n`)).n)
    const id = await issue()
    await setStatus(id, 'sent')
    const before = await count()
    await archive(id)
    expect(await count()).toBe(before - 1)
  })

  it('con la suscripción vencida se puede archivar y restaurar', async () => {
    const id = await issue()
    await setStatus(id, 'sent')
    await db.admin(`update subscriptions set current_period_end = now() - interval '1 day' where company_id = $1`, [A.companyId])
    try {
      await archive(id)
      await archive(id, false)
      expect((await row(id))!.archived_at).toBeNull()
    } finally {
      await db.admin(`update subscriptions set current_period_end = now() + interval '30 days' where company_id = $1`, [A.companyId])
    }
  })
})

describe('seguridad', () => {
  it('otro negocio no puede archivar mis cotizaciones', async () => {
    const id = await issue()
    await setStatus(id, 'sent')
    expect(await pgError(archive(id, true, B.userId))).toContain('not_found')
    expect((await row(id))!.archived_at).toBeNull()
  })

  it('no se puede archivar escribiendo directo en la tabla ni sin sesión', async () => {
    const id = await issue()
    await setStatus(id, 'sent')
    expect(await pgError(one(`update quotations set archived_at = now() where id = $1`, [id]))).toMatch(/permission denied/)
    expect(await pgError(db.as(null, () => db.pg.query(`select set_quotation_archived($1, true)`, [id])))).toMatch(/permission denied/)
  })
})
