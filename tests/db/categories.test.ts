// @vitest-environment node
/**
 * Categorías y subcategorías de productos (migración 20261206000400).
 * Reglas: dos niveles, nombres únicos entre hermanas, ruta legible calculada por la
 * base de datos, aislamiento entre negocios y conversión del texto libre anterior.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, pgError, type TestDb } from './harness'

let db: TestDb
let A: { userId: string; companyId: string }
let B: { userId: string; companyId: string }

const asA = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => db.as(A.userId, async () => (await db.pg.query<T>(sql, params)).rows)
const asB = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => db.as(B.userId, async () => (await db.pg.query<T>(sql, params)).rows)

const newCategory = async (name: string, parentId: string | null = null) =>
  (await asA<{ id: string }>(`insert into product_categories (company_id, parent_id, name) values ($1, $2, $3) returning id`, [A.companyId, parentId, name]))[0]!.id

const newProduct = async (name: string, categoryId: string | null) =>
  (
    await asA<{ id: string; category: string }>(
      `insert into products (company_id, kind, name, unit, unit_price, currency, category_id) values ($1, 'product', $2, 'Unidad', 10, 'PEN', $3) returning id, category`,
      [A.companyId, name, categoryId],
    )
  )[0]!

const categoryOf = async (productId: string) =>
  (await db.admin<{ category_id: string | null; category: string }>(`select category_id, category from products where id = $1`, [productId]))[0]!

beforeAll(async () => {
  // Datos con categorías en texto libre ANTES de la migración, para probar la conversión.
  db = await createTestDb({ until: '20261206000400' })
  A = await db.signUp('ana@negocio-a.pe', 'Ana')
  B = await db.signUp('beto@negocio-b.pe', 'Beto')
  for (const [name, category] of [
    ['Tarjetas', 'Impresos'],
    ['Volantes', '  impresos '],
    ['Logo', 'Diseño'],
    ['Sin nada', ''],
  ]) {
    await db.admin(`insert into products (company_id, kind, name, unit, unit_price, currency, category) values ($1, 'product', $2, 'Unidad', 1, 'PEN', $3)`, [A.companyId, name, category])
  }
  await db.migrateRest()
})

describe('conversión de las categorías escritas a mano', () => {
  it('crea una categoría por nombre (sin duplicar por mayúsculas o espacios) y la asigna', async () => {
    const cats = await db.admin<{ name: string; parent_id: string | null }>(`select name, parent_id from product_categories where company_id = $1 order by name`, [A.companyId])
    expect(cats.map((c) => c.name)).toEqual(['Diseño', 'Impresos'])
    expect(cats.every((c) => c.parent_id === null)).toBe(true)
    const rows = await db.admin<{ name: string; category: string; has: boolean }>(
      `select name, category, category_id is not null as has from products where company_id = $1 order by name`,
      [A.companyId],
    )
    expect(rows).toEqual([
      { name: 'Logo', category: 'Diseño', has: true },
      { name: 'Sin nada', category: '', has: false },
      { name: 'Tarjetas', category: 'Impresos', has: true },
      { name: 'Volantes', category: 'Impresos', has: true },
    ])
  })
})

describe('reglas de categorías', () => {
  it('calcula la ruta legible del producto y la actualiza al renombrar', async () => {
    const parent = await newCategory('Servicios web')
    const child = await newCategory('Hosting', parent)
    const p = await newProduct('Plan anual', child)
    expect(p.category).toBe('Servicios web › Hosting')
    await asA(`update product_categories set name = 'Web' where id = $1`, [parent])
    expect((await categoryOf(p.id)).category).toBe('Web › Hosting')
    await asA(`update product_categories set name = 'Hosting compartido' where id = $1`, [child])
    expect((await categoryOf(p.id)).category).toBe('Web › Hosting compartido')
  })

  it('el cliente no puede escribir la ruta de texto a mano', async () => {
    expect(await pgError(asA(`insert into products (company_id, kind, name, unit, unit_price, currency, category) values ($1, 'product', 'X', 'Unidad', 1, 'PEN', 'Falsa')`, [A.companyId]))).toMatch(
      /permission denied/,
    )
  })

  it('solo hay dos niveles', async () => {
    const parent = await newCategory('Nivel 1')
    const child = await newCategory('Nivel 2', parent)
    expect(await pgError(newCategory('Nivel 3', child))).toContain('category_depth')
    // Una categoría con subcategorías no puede volverse subcategoría.
    const other = await newCategory('Otra')
    expect(await pgError(asA(`update product_categories set parent_id = $1 where id = $2`, [other, parent]))).toContain('category_depth')
  })

  it('no repite nombres entre hermanas (sin importar mayúsculas ni tildes)', async () => {
    const parent = await newCategory('Papelería')
    await newCategory('Sobres', parent)
    expect(await pgError(newCategory('papeleria'))).toMatch(/duplicate key|unique/)
    expect(await pgError(newCategory('SOBRES', parent))).toMatch(/duplicate key|unique/)
    // El mismo nombre en otro lugar del árbol sí se permite.
    await expect(newCategory('Sobres')).resolves.toBeTruthy()
  })

  it('eliminar una categoría elimina sus subcategorías y deja los productos sin categoría', async () => {
    const parent = await newCategory('Temporal')
    const child = await newCategory('Hija', parent)
    const p1 = await newProduct('En categoría', parent)
    const p2 = await newProduct('En subcategoría', child)
    await asA(`delete from product_categories where id = $1`, [parent])
    expect(await db.admin(`select 1 from product_categories where id in ($1, $2)`, [parent, child])).toHaveLength(0)
    expect(await categoryOf(p1.id)).toEqual({ category_id: null, category: '' })
    expect(await categoryOf(p2.id)).toEqual({ category_id: null, category: '' })
    // Los productos siguen existiendo y en su negocio.
    expect(await db.admin(`select 1 from products where id in ($1, $2) and company_id = $3`, [p1.id, p2.id, A.companyId])).toHaveLength(2)
  })

  it('con la suscripción vencida no se pueden crear ni cambiar categorías', async () => {
    const cat = await newCategory('Antes de vencer')
    await db.admin(`update subscriptions set current_period_end = now() - interval '1 day' where company_id = $1`, [A.companyId])
    try {
      expect(await pgError(newCategory('Nueva'))).toContain('subscription_expired')
      expect(await pgError(asA(`update product_categories set name = 'Cambio' where id = $1`, [cat]))).toContain('subscription_expired')
      expect(await pgError(asA(`delete from product_categories where id = $1`, [cat]))).toContain('subscription_expired')
    } finally {
      await db.admin(`update subscriptions set current_period_end = now() + interval '30 days' where company_id = $1`, [A.companyId])
    }
  })
})

describe('aislamiento entre negocios', () => {
  it('B no ve, cambia ni borra las categorías de A', async () => {
    const cat = await newCategory('Privada de A')
    expect(await asB(`select * from product_categories where id = $1`, [cat])).toHaveLength(0)
    expect(await asB(`select * from product_categories`)).toHaveLength(0)
    await asB(`update product_categories set name = 'Hackeada' where id = $1`, [cat])
    await asB(`delete from product_categories where id = $1`, [cat])
    expect(await db.admin<{ name: string }>(`select name from product_categories where id = $1`, [cat])).toEqual([{ name: 'Privada de A' }])
  })

  it('B no puede crear categorías en A ni colgar subcategorías de una categoría de A', async () => {
    const cat = await newCategory('Padre de A')
    expect(await pgError(asB(`insert into product_categories (company_id, name) values ($1, 'Intrusa')`, [A.companyId]))).toMatch(/row-level security/)
    expect(await pgError(asB(`insert into product_categories (company_id, parent_id, name) values ($1, $2, 'Hija intrusa')`, [B.companyId, cat]))).toMatch(/foreign key/)
  })

  it('B no puede asignar a su producto una categoría de A', async () => {
    const cat = await newCategory('Solo para A')
    expect(
      await pgError(
        asB(`insert into products (company_id, kind, name, unit, unit_price, currency, category_id) values ($1, 'product', 'X', 'Unidad', 1, 'PEN', $2)`, [B.companyId, cat]),
      ),
    ).toMatch(/foreign key/)
  })

  it('no se puede mover una categoría a otro negocio y anónimo no ve nada', async () => {
    const cat = await newCategory('Fija')
    expect(await pgError(asA(`update product_categories set company_id = $1 where id = $2`, [B.companyId, cat]))).toMatch(/permission denied/)
    expect(await pgError(db.as(null, () => db.pg.query(`select * from product_categories`)))).toMatch(/permission denied/)
  })
})
