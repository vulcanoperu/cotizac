// @vitest-environment node
/** Reglas de negocio en la base de datos: emisión, numeración, inmutabilidad, límites y suscripción. */
import { beforeAll, describe, expect, it } from 'vitest'
import { calculateTotals, type LineInput } from '@/lib/currency/money'
import { createTestDb, pgError, type TestDb } from './harness'

let db: TestDb
let U: { userId: string; companyId: string }
let clientId: string

const baseDraft = (over: Record<string, unknown> = {}) => ({
  quotationId: null as string | null,
  clientId,
  currency: 'PEN',
  taxMode: 'excluded',
  taxRate: '18',
  lines: [
    { productId: null, name: 'Banner 2x1', description: 'Lona', unit: 'unidad', quantity: '2', unitPrice: '45.50', discountType: 'percent', discountValue: '10' },
    { productId: null, name: '', description: '', unit: 'unidad', quantity: '1', unitPrice: '999', discountType: 'percent', discountValue: '0' },
    { productId: null, name: 'Diseño', description: '', unit: 'servicio', quantity: '1', unitPrice: '120', discountType: 'amount', discountValue: '20' },
  ],
  globalDiscountType: 'amount',
  globalDiscountValue: '5',
  issueDate: '2026-12-06',
  validUntil: '2026-12-21',
  terms: 'Entrega en 3 días',
  paymentMethod: 'Yape',
  notes: '',
  ...over,
})

const q1 = async <T = Record<string, unknown>,>(sql: string, params: unknown[] = []) =>
  db.as(U.userId, async () => (await db.pg.query<T>(sql, params)).rows[0]!)

const rpc = async (fn: string, draft: Record<string, unknown>) => (await q1<{ id: string }>(`select ${fn}($1::jsonb) as id`, [JSON.stringify(draft)])).id

beforeAll(async () => {
  db = await createTestDb()
  U = await db.signUp('rosa@inti.pe', 'Rosa Huamán')
  await db.admin(`update companies set trade_name = 'Inti Gráfica', brand_color = 'green' where id = $1`, [U.companyId])
  clientId = (await q1<{ id: string }>(`insert into clients (company_id, kind, name, document_number) values ($1, 'company', 'Constructora Andina', '20123456789') returning id`, [U.companyId])).id
})

describe('emitir cotizaciones', () => {
  it('recalcula los importes en la base de datos igual que el frontend (ignora líneas sin nombre)', async () => {
    const draft = baseDraft()
    const id = await rpc('issue_quotation', draft)
    const q = await q1<Record<string, string>>(`select items_total::text, global_discount::text, subtotal::text, tax::text, total::text from quotations where id = $1`, [id])
    const expected = calculateTotals({
      lines: draft.lines.filter((l) => l.name) as LineInput[],
      globalDiscountType: 'amount',
      globalDiscountValue: '5',
      taxMode: 'excluded',
      taxRate: '18',
    })
    expect(q).toEqual({ items_total: expected.itemsTotal, global_discount: expected.globalDiscount, subtotal: expected.subtotal, tax: expected.tax, total: expected.total })
    const items = await db.as(U.userId, async () => (await db.pg.query(`select position, name, line_total::text from quotation_items where quotation_id = $1 order by position`, [id])).rows)
    expect(items).toEqual([
      { position: 1, name: 'Banner 2x1', line_total: expected.lines[0]!.total },
      { position: 2, name: 'Diseño', line_total: expected.lines[1]!.total },
    ])
  })

  it('numera de forma correlativa por empresa y guarda la copia histórica con el color', async () => {
    const id = await rpc('issue_quotation', baseDraft())
    const q = await q1<{ number: string; status: string; snapshot: { issuer: { tradeName: string; brandColor: string }; client: { name: string } } }>(
      `select number, status, snapshot from quotations where id = $1`,
      [id],
    )
    expect(q.number).toBe('COT-0002')
    expect(q.status).toBe('issued')
    expect(q.snapshot.issuer).toMatchObject({ tradeName: 'Inti Gráfica', brandColor: 'green' })
    expect(q.snapshot.client.name).toBe('Constructora Andina')
    const history = await db.as(U.userId, async () => (await db.pg.query(`select status from quotation_status_history where quotation_id = $1 order by changed_at`, [id])).rows)
    expect(history).toEqual([{ status: 'draft' }, { status: 'issued' }])
  })

  it('la copia histórica no cambia si después se edita la empresa o el cliente', async () => {
    const id = await rpc('issue_quotation', baseDraft())
    await db.admin(`update companies set trade_name = 'Otro nombre', brand_color = 'red' where id = $1`, [U.companyId])
    await q1(`update clients set name = 'Nombre nuevo' where id = $1 returning id`, [clientId])
    const q = await q1<{ snapshot: { issuer: { tradeName: string; brandColor: string }; client: { name: string } }; client_name: string }>(
      `select snapshot, client_name from quotations where id = $1`,
      [id],
    )
    expect(q.snapshot.issuer).toMatchObject({ tradeName: 'Inti Gráfica', brandColor: 'green' })
    expect(q.snapshot.client.name).toBe('Constructora Andina')
    expect(q.client_name).toBe('Constructora Andina')
    await db.admin(`update companies set trade_name = 'Inti Gráfica', brand_color = 'green' where id = $1`, [U.companyId])
    await q1(`update clients set name = 'Constructora Andina' where id = $1 returning id`, [clientId])
  })

  it('una cotización emitida no se puede volver a guardar ni borrar', async () => {
    const id = await rpc('issue_quotation', baseDraft())
    expect(await pgError(rpc('save_quotation_draft', baseDraft({ quotationId: id })))).toContain('already_issued')
    expect(await pgError(rpc('issue_quotation', baseDraft({ quotationId: id })))).toContain('already_issued')
    expect(await pgError(q1(`select delete_quotation_draft($1)`, [id]))).toContain('already_issued')
  })

  it('no emite una cotización sin ítems y no deja nada guardado', async () => {
    const before = await q1<{ n: string }>(`select count(*)::text as n from quotations`)
    expect(await pgError(rpc('issue_quotation', baseDraft({ lines: [] })))).toContain('empty_quotation')
    const after = await q1<{ n: string }>(`select count(*)::text as n from quotations`)
    expect(after.n).toBe(before.n)
  })

  it('rechaza fechas incoherentes', async () => {
    expect(await pgError(rpc('save_quotation_draft', baseDraft({ validUntil: '2026-12-01' })))).toContain('invalid_dates')
  })
})

describe('borradores, estados y duplicados', () => {
  it('un borrador se guarda sin número y sin consumir el plan', async () => {
    const usageBefore = await q1<{ quotesThisMonth: number }>(`select get_plan_usage() ->> 'quotesThisMonth' as "quotesThisMonth"`)
    const id = await rpc('save_quotation_draft', baseDraft())
    const q = await q1<{ number: string | null; status: string }>(`select number, status from quotations where id = $1`, [id])
    expect(q).toEqual({ number: null, status: 'draft' })
    const usageAfter = await q1<{ quotesThisMonth: number }>(`select get_plan_usage() ->> 'quotesThisMonth' as "quotesThisMonth"`)
    expect(usageAfter.quotesThisMonth).toBe(usageBefore.quotesThisMonth)
    // Reemplazar el borrador conserva el id y reemplaza las líneas.
    const again = await rpc('save_quotation_draft', baseDraft({ quotationId: id, lines: [baseDraft().lines[0]] }))
    expect(again).toBe(id)
    const items = await q1<{ n: string }>(`select count(*)::text as n from quotation_items where quotation_id = $1`, [id])
    expect(items.n).toBe('1')
    await q1(`select delete_quotation_draft($1)`, [id])
    expect(await db.admin(`select 1 from quotations where id = $1`, [id])).toHaveLength(0)
  })

  it('cambia el estado solo de forma explícita y registra el historial', async () => {
    const id = await rpc('issue_quotation', baseDraft())
    await q1(`select change_quotation_status($1, 'sent')`, [id])
    await q1(`select change_quotation_status($1, 'accepted')`, [id])
    expect(await pgError(q1(`select change_quotation_status($1, 'draft')`, [id]))).toContain('invalid_status')
    const history = await db.as(U.userId, async () => (await db.pg.query(`select status from quotation_status_history where quotation_id = $1 order by changed_at`, [id])).rows)
    expect(history.map((h) => (h as { status: string }).status)).toEqual(['draft', 'issued', 'sent', 'accepted'])
  })

  it('duplicar crea un borrador nuevo enlazado al original', async () => {
    const id = await rpc('issue_quotation', baseDraft())
    const copy = (await q1<{ id: string }>(`select duplicate_quotation($1) as id`, [id])).id
    const q = await q1<{ status: string; number: string | null; duplicated_from: string; total: string }>(
      `select status, number, duplicated_from, total::text from quotations where id = $1`,
      [copy],
    )
    const original = await q1<{ total: string }>(`select total::text from quotations where id = $1`, [id])
    expect(q).toEqual({ status: 'draft', number: null, duplicated_from: id, total: original.total })
  })

  it('los contadores del inicio cuentan clientes y productos activos y todas las cotizaciones', async () => {
    const counts = await q1<{ c: { clients: number; products: number; quotations: number } }>(`select get_home_counts() as c`)
    const total = await q1<{ n: string }>(`select count(*)::text as n from quotations`)
    expect(counts.c).toEqual({ clients: 1, products: 0, quotations: Number(total.n) })
  })
})

describe('límites del plan y suscripción', () => {
  it('los planes tienen los precios y límites acordados', async () => {
    const plans = await db.admin<Record<string, string | number>>(
      `select code, monthly_price::text as monthly, yearly_price::text as yearly, max_users, max_clients, max_products, max_quotes_per_month from plans order by sort_order`,
    )
    expect(plans).toEqual([
      { code: 'basic', monthly: '10.00', yearly: '100.00', max_users: 1, max_clients: 50, max_products: 50, max_quotes_per_month: 50 },
      { code: 'pro', monthly: '20.00', yearly: '200.00', max_users: 5, max_clients: 200, max_products: 200, max_quotes_per_month: 200 },
      { code: 'business', monthly: '50.00', yearly: '500.00', max_users: 10, max_clients: 1000, max_products: 1000, max_quotes_per_month: 1000 },
    ])
  })

  it('respeta el límite mensual de cotizaciones', async () => {
    const usage = await q1<{ n: string }>(`select (get_plan_usage() ->> 'quotesThisMonth') as n`)
    await db.admin(`update plans set max_quotes_per_month = $1 where code = 'basic'`, [Number(usage.n)])
    expect(await pgError(rpc('issue_quotation', baseDraft()))).toContain('limit_quotes')
    // Los borradores siguen permitidos.
    await expect(rpc('save_quotation_draft', baseDraft())).resolves.toBeTruthy()
    await db.admin(`update plans set max_quotes_per_month = 50 where code = 'basic'`)
  })

  it('respeta el límite de clientes, también al restaurar uno archivado', async () => {
    await db.admin(`update plans set max_clients = 2 where code = 'basic'`)
    const second = (await q1<{ id: string }>(`insert into clients (company_id, kind, name) values ($1, 'person', 'Segundo') returning id`, [U.companyId])).id
    expect(await pgError(q1(`insert into clients (company_id, kind, name) values ($1, 'person', 'Tercero') returning id`, [U.companyId]))).toContain('limit_clients')
    await q1(`update clients set archived_at = now() where id = $1 returning id`, [second])
    const third = (await q1<{ id: string }>(`insert into clients (company_id, kind, name) values ($1, 'person', 'Tercero') returning id`, [U.companyId])).id
    expect(third).toBeTruthy()
    expect(await pgError(q1(`update clients set archived_at = null where id = $1 returning id`, [second]))).toContain('limit_clients')
    await db.admin(`update plans set max_clients = 50 where code = 'basic'`)
  })

  it('con la suscripción vencida: se puede leer y archivar, pero no crear ni emitir', async () => {
    await db.admin(`update subscriptions set current_period_end = now() - interval '1 day' where company_id = $1`, [U.companyId])
    expect(await pgError(q1(`insert into clients (company_id, kind, name) values ($1, 'person', 'Nuevo') returning id`, [U.companyId]))).toContain('subscription_expired')
    expect(await pgError(q1(`update clients set name = 'Editado' where id = $1 returning id`, [clientId]))).toContain('subscription_expired')
    expect(await pgError(rpc('issue_quotation', baseDraft()))).toContain('subscription_expired')
    expect(await pgError(rpc('save_quotation_draft', baseDraft()))).toContain('subscription_expired')
    await expect(q1(`update clients set archived_at = now() where id = $1 returning id`, [clientId])).resolves.toBeTruthy()
    await expect(q1(`select count(*) from quotations`)).resolves.toBeTruthy()
    await db.admin(`update subscriptions set current_period_end = now() + interval '30 days' where company_id = $1`, [U.companyId])
    await q1(`update clients set archived_at = null where id = $1 returning id`, [clientId])
  })

  it('la numeración no se repite aunque se borren borradores', async () => {
    const numbers = await db.as(U.userId, async () => (await db.pg.query<{ number: string }>(`select number from quotations where number is not null order by number`)).rows.map((r) => r.number))
    expect(new Set(numbers).size).toBe(numbers.length)
    expect(numbers[0]).toBe('COT-0001')
  })
})
