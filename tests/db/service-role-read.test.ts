// @vitest-environment node
/**
 * Visor local (visualize/): la llave secreta (service_role) puede LEER todas las tablas
 * públicas, pero no escribir. Se simula un proyecto nuevo de Supabase, que no concede
 * nada a service_role, y se aplica la migración 20261209000100.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createTestDb, pgError } from './harness'

const sql = readFileSync(join(process.cwd(), 'supabase', 'migrations', '20261209000100_service_role_read.sql'), 'utf8')

describe('lectura para service_role (visor local)', () => {
  it('lee todas las tablas públicas, no escribe, y la app sigue igual', async () => {
    const db = await createTestDb()
    await db.signUp('ana@negocio-a.pe', 'Ana')
    // Proyecto nuevo de Supabase: service_role sin permisos sobre las tablas.
    await db.pg.exec(`revoke all on all tables in schema public from service_role`)
    await db.pg.exec(sql)
    await db.pg.exec(sql) // se puede volver a ejecutar

    const asService = async <T>(fn: () => Promise<T>) => {
      await db.pg.exec(`begin; set local role service_role`)
      try {
        return await fn()
      } finally {
        await db.pg.exec(`rollback`)
      }
    }
    const tables = (await db.admin<{ t: string }>(`select tablename as t from pg_tables where schemaname = 'public' order by 1`)).map((r) => r.t)
    expect(tables).toEqual(expect.arrayContaining(['companies', 'clients', 'products', 'quotations', 'quotation_items', 'payments']))
    for (const t of tables) {
      await asService(() => db.pg.query(`select * from public.${t} limit 1`))
    }
    const [{ n }] = (await asService(() => db.pg.query<{ n: number }>(`select count(*)::int as n from public.companies`))).rows as [{ n: number }]
    expect(n).toBe(1)

    expect(await pgError(asService(() => db.pg.query(`update public.companies set trade_name = 'x'`)))).toContain('permission denied')
    expect(await pgError(asService(() => db.pg.query(`delete from public.clients`)))).toContain('permission denied')
    expect(await pgError(asService(() => db.pg.query(`insert into public.plans (code, name, monthly_price, yearly_price, max_users, max_clients, max_products, max_quotes_per_month) values ('basic','x',0,0,1,1,1,1)`)))).toContain('permission denied')

    // anon sigue sin poder leer
    await db.pg.exec(`begin; set local role anon`)
    const anonErr = await pgError(db.pg.query(`select * from public.companies`))
    await db.pg.exec(`rollback`)
    expect(anonErr).toContain('permission denied')
  })
})
