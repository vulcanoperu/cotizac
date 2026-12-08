// @vitest-environment node
/**
 * Eliminar clientes y productos (migración 20261207000000).
 * Reglas: solo si nunca se usaron en una cotización (ni en un borrador); si ya se
 * usaron, la base de datos lo rechaza (se archivan). Nadie elimina lo de otro negocio,
 * ni sin sesión, ni con DELETE directo. Eliminar libera el lugar en el límite del plan.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, pgError, type TestDb } from './harness'

let db: TestDb
let A: { userId: string; companyId: string }
let B: { userId: string; companyId: string }

const asUser = async <T = Record<string, unknown>,>(userId: string | null, sql: string, params: unknown[] = []) =>
  db.as(userId, async () => (await db.pg.query<T>(sql, params)).rows)
const one = async <T = Record<string, unknown>,>(sql: string, params: unknown[] = []) => (await asUser<T>(A.userId, sql, params))[0]!

const newClient = async (name = 'Cliente de prueba') =>
  (await one<{ id: string }>(`insert into clients (company_id, kind, name) values ($1, 'person', $2) returning id`, [A.companyId, name])).id
const newProduct = async (name = 'Producto de prueba') =>
  (await one<{ id: string }>(`insert into products (company_id, kind, name, unit, unit_price, currency) values ($1, 'product', $2, 'unidad', 10, 'PEN') returning id`, [A.companyId, name])).id

const draft = (clientId: string, productId: string | null) =>
  JSON.stringify({
    quotationId: null,
    clientId,
    currency: 'PEN',
    taxMode: 'excluded',
    taxRate: '18',
    lines: [{ productId, name: 'Línea', description: '', unit: 'unidad', quantity: '1', unitPrice: '10', discountType: 'percent', discountValue: '' }],
    globalDiscountType: 'percent',
    globalDiscountValue: '',
    issueDate: '2026-12-07',
    validUntil: '2026-12-22',
    terms: '',
    paymentMethod: '',
    notes: '',
  })

const exists = async (table: 'clients' | 'products', id: string) => (await db.admin(`select 1 from ${table} where id = $1`, [id])).length === 1

beforeAll(async () => {
  db = await createTestDb()
  A = await db.signUp('ana@negocio-a.pe', 'Ana')
  B = await db.signUp('beto@negocio-b.pe', 'Beto')
})

describe('eliminar clientes', () => {
  it('un cliente sin cotizaciones se elimina', async () => {
    const id = await newClient()
    await one(`select delete_client($1)`, [id])
    expect(await exists('clients', id)).toBe(false)
  })

  it('un cliente con una cotización (aunque sea borrador) no se elimina', async () => {
    const withDraft = await newClient('Con borrador')
    await one(`select save_quotation_draft($1::jsonb)`, [draft(withDraft, null)])
    expect(await pgError(one(`select delete_client($1)`, [withDraft]))).toContain('in_use')
    expect(await exists('clients', withDraft)).toBe(true)

    const withIssued = await newClient('Con emitida')
    await one(`select issue_quotation($1::jsonb)`, [draft(withIssued, null)])
    expect(await pgError(one(`select delete_client($1)`, [withIssued]))).toContain('in_use')
    expect(await exists('clients', withIssued)).toBe(true)
  })

  it('un cliente archivado sin cotizaciones también se elimina', async () => {
    const id = await newClient('Archivado')
    await one(`update clients set archived_at = now() where id = $1`, [id])
    await one(`select delete_client($1)`, [id])
    expect(await exists('clients', id)).toBe(false)
  })
})

describe('eliminar productos', () => {
  it('un producto que no está en ninguna cotización se elimina', async () => {
    const id = await newProduct()
    await one(`select delete_product($1)`, [id])
    expect(await exists('products', id)).toBe(false)
  })

  it('un producto usado en una cotización (aunque sea borrador) no se elimina', async () => {
    const client = await newClient('Para productos')
    const inDraft = await newProduct('En borrador')
    await one(`select save_quotation_draft($1::jsonb)`, [draft(client, inDraft)])
    expect(await pgError(one(`select delete_product($1)`, [inDraft]))).toContain('in_use')
    expect(await exists('products', inDraft)).toBe(true)
  })

  it('un borrador que traía un producto ya eliminado se guarda igual (la línea conserva sus datos)', async () => {
    const client = await newClient('Borrador local')
    const gone = await newProduct('Ya no existe')
    await one(`select delete_product($1)`, [gone])
    const { id } = await one<{ id: string }>(`select save_quotation_draft($1::jsonb) as id`, [draft(client, gone)])
    const items = await db.admin<{ product_id: string | null; name: string }>(`select product_id, name from quotation_items where quotation_id = $1`, [id])
    expect(items).toEqual([{ product_id: null, name: 'Línea' }])
  })
})

describe('seguridad', () => {
  it('nadie elimina clientes o productos de otro negocio', async () => {
    const client = await newClient('De Ana')
    const product = await newProduct('De Ana')
    expect(await pgError(asUser(B.userId, `select delete_client($1)`, [client]))).toContain('not_found')
    expect(await pgError(asUser(B.userId, `select delete_product($1)`, [product]))).toContain('not_found')
    expect(await exists('clients', client)).toBe(true)
    expect(await exists('products', product)).toBe(true)
  })

  it('sin sesión no se puede ejecutar', async () => {
    const client = await newClient('Sin sesión')
    expect(await pgError(asUser(null, `select delete_client($1)`, [client]))).toMatch(/permission denied/)
    expect(await pgError(asUser(null, `select delete_product($1)`, [client]))).toMatch(/permission denied/)
  })

  it('el DELETE directo sigue prohibido: solo por la función', async () => {
    const client = await newClient('Directo')
    const product = await newProduct('Directo')
    expect(await pgError(one(`delete from clients where id = $1`, [client]))).toMatch(/permission denied/)
    expect(await pgError(one(`delete from products where id = $1`, [product]))).toMatch(/permission denied/)
  })
})

describe('límite del plan', () => {
  it('eliminar libera el lugar: se puede volver a crear', async () => {
    const C = await db.signUp('caro@negocio-c.pe', 'Caro')
    await db.admin(`update plans set max_products = 1 where code = (select plan_code from subscriptions where company_id = $1)`, [C.companyId])
    const insert = () =>
      asUser<{ id: string }>(C.userId, `insert into products (company_id, kind, name, unit, unit_price, currency) values ($1, 'product', 'Único', 'unidad', 1, 'PEN') returning id`, [C.companyId])
    const [first] = await insert()
    expect(await pgError(insert())).toContain('limit_products')
    await asUser(C.userId, `select delete_product($1)`, [first!.id])
    await insert()
  })
})
