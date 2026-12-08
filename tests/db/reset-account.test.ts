// @vitest-environment node
/**
 * Script manual `supabase/scripts/reset_account.sql` (reiniciar una cuenta de prueba).
 * Borra solo los datos del negocio indicado y deja la bienvenida pendiente.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createTestDb, pgError, type TestDb } from './harness'

const SCRIPT = readFileSync(join(process.cwd(), 'supabase', 'scripts', 'reset_account.sql'), 'utf8')
const run = (db: TestDb, email: string) => db.pg.exec(SCRIPT.replace('TU_CORREO@ejemplo.com', email))

async function seed(db: TestDb, user: { userId: string; companyId: string }) {
  const cid = user.companyId
  const [cat] = await db.admin<{ id: string }>(`insert into product_categories (company_id, name) values ($1, 'Diseño') returning id`, [cid])
  const [product] = await db.admin<{ id: string }>(
    `insert into products (company_id, kind, name, unit, unit_price, currency, category_id) values ($1, 'product', 'Banner', 'Unidad', 50, 'PEN', $2) returning id`,
    [cid, cat!.id],
  )
  const [client] = await db.admin<{ id: string }>(`insert into clients (company_id, kind, name, document_number) values ($1, 'person', 'Lucía', '45678912') returning id`, [cid])
  await db.admin(`update companies set trade_name = 'Mi tienda', ruc = '20123456789' where id = $1`, [cid])
  await db.admin(`update company_settings set number_prefix = 'PRE-', validity_days = 30 where company_id = $1`, [cid])
  await db.admin(`update profiles set onboarded_at = now() where id = $1`, [user.userId])
  await db.as(user.userId, () => db.pg.query(`select set_quotation_start_number(120)`))
  const draft = {
    quotationId: null, clientId: client!.id, currency: 'PEN', taxMode: 'excluded', taxRate: '18',
    lines: [{ productId: product!.id, name: 'Banner', description: '', unit: 'Unidad', quantity: '1', unitPrice: '50', discountType: 'percent', discountValue: '' }],
    globalDiscountType: 'percent', globalDiscountValue: '', issueDate: '2026-12-06', validUntil: '2026-12-21', terms: '', paymentMethod: '', notes: '',
  }
  await db.as(user.userId, () => db.pg.query(`select issue_quotation($1::jsonb)`, [JSON.stringify(draft)]))
}

const count = async (db: TestDb, table: string, cid: string) =>
  (await db.admin<{ n: number }>(`select count(*)::int as n from ${table} where company_id = $1`, [cid]))[0]!.n

describe('reiniciar cuenta de prueba', () => {
  it('borra los datos del negocio, deja la bienvenida pendiente y no toca otros negocios', async () => {
    const db = await createTestDb()
    const A = await db.signUp('ana@negocio-a.pe', 'Ana')
    const B = await db.signUp('beto@negocio-b.pe', 'Beto')
    await seed(db, A)
    await seed(db, B)

    await run(db, 'ANA@negocio-a.pe ')

    for (const t of ['quotations', 'quotation_items', 'quotation_status_history', 'products', 'product_categories', 'clients', 'usage_counters']) {
      expect(await count(db, t, A.companyId), t).toBe(0)
      expect(await count(db, t, B.companyId), t).toBeGreaterThan(0)
    }
    const [company] = await db.admin<{ trade_name: string; ruc: string }>(`select trade_name, ruc from companies where id = $1`, [A.companyId])
    expect(company).toEqual({ trade_name: '', ruc: '' })
    const [settings] = await db.admin<{ number_prefix: string; validity_days: number }>(`select number_prefix, validity_days from company_settings where company_id = $1`, [A.companyId])
    expect(settings).toEqual({ number_prefix: 'COT-', validity_days: 15 })
    const [counter] = await db.admin<{ next_number: number; start_number: number }>(`select next_number, start_number from quotation_counters where company_id = $1`, [A.companyId])
    expect(counter).toEqual({ next_number: 1, start_number: 1 })
    const [profile] = await db.admin<{ onboarded_at: string | null; full_name: string }>(`select onboarded_at, full_name from profiles where id = $1`, [A.userId])
    expect(profile).toEqual({ onboarded_at: null, full_name: 'Ana' })
    // Conserva el usuario, su negocio y su plan.
    expect(await count(db, 'company_members', A.companyId)).toBe(1)
    expect(await count(db, 'subscriptions', A.companyId)).toBe(1)
    // El otro negocio sigue igual.
    const [other] = await db.admin<{ trade_name: string }>(`select trade_name from companies where id = $1`, [B.companyId])
    expect(other!.trade_name).toBe('Mi tienda')
  })

  it('con un correo que no existe no borra nada', async () => {
    const db = await createTestDb()
    const A = await db.signUp('ana@negocio-a.pe', 'Ana')
    await seed(db, A)
    expect(await pgError(run(db, 'nadie@ejemplo.com'))).toContain('No existe un usuario')
    expect(await count(db, 'quotations', A.companyId)).toBe(1)
  })
})
