// @vitest-environment node
/**
 * Las migraciones 000600 (archivar) y 000700 (número inicial) se pueden volver a
 * ejecutar en el SQL Editor sin errores ni pérdida de datos (p. ej. si una quedó
 * a medias o se ejecutó dos veces).
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createTestDb, pgError } from './harness'

const sql = (file: string) => readFileSync(join(process.cwd(), 'supabase', 'migrations', file), 'utf8')

describe('volver a ejecutar migraciones', () => {
  it('000600 y 000700 dos veces seguidas conservan datos y reglas', async () => {
    const db = await createTestDb()
    const A = await db.signUp('ana@negocio-a.pe', 'Ana')
    await db.as(A.userId, () => db.pg.query(`select set_quotation_start_number(500)`))

    await db.pg.exec(sql('20261206000600_archive_quotations.sql'))
    await db.pg.exec(sql('20261206000700_quotation_start_number.sql'))

    const [row] = await db.as(A.userId, async () => (await db.pg.query<{ n: { startNumber: number } }>(`select get_quotation_numbering() as n`)).rows)
    expect(row!.n.startNumber).toBe(500)

    const triggers = await db.admin<{ n: number }>(`select count(*)::int as n from pg_trigger where tgname = 'quotations_archive_rules'`)
    expect(triggers[0]!.n).toBe(1)
    // La restricción sigue vigente (una sola vez): un borrador no puede quedar archivado.
    const checks = await db.admin<{ n: number }>(`select count(*)::int as n from pg_constraint where conname = 'quotations_archived_not_draft'`)
    expect(checks[0]!.n).toBe(1)
    // Las funciones siguen validando como antes.
    expect(await pgError(db.as(A.userId, () => db.pg.query(`select set_quotation_start_number(0)`)))).toContain('invalid_start_number')
  })

  it('el registro abierto (D-30) dos veces seguidas conserva el interruptor elegido', async () => {
    const db = await createTestDb()
    await db.admin(`update private.signup_config set invite_only = true`)
    await db.pg.exec(sql('20261208000000_open_signup.sql'))
    const [cfg] = await db.admin<{ invite_only: boolean; n: number }>(`select bool_and(invite_only) as invite_only, count(*)::int as n from private.signup_config`)
    expect(cfg).toEqual({ invite_only: true, n: 1 })
  })

  it('el panel de administración (D-32) dos veces seguidas conserva pagos y permisos', async () => {
    const db = await createTestDb()
    const A = await db.signUp('admin@cotiza.pe', 'Admin')
    await db.admin(`update profiles set is_platform_admin = true where id = $1`, [A.userId])
    await db.as(A.userId, () => db.pg.query(`select admin_grant_plan($1, 'basic', 1, '10', 'yape')`, [A.companyId]))
    await db.pg.exec(sql('20261209000000_admin_panel.sql'))
    expect(await db.admin(`select 1 from payments`)).toHaveLength(1)
    expect(await pgError(db.as(A.userId, () => db.pg.query(`select * from payments`)))).toMatch(/permission denied/)
    const [s] = await db.as(A.userId, async () => (await db.pg.query<{ r: { accounts: number } }>(`select admin_stats() as r`)).rows)
    expect(s!.r.accounts).toBe(1)
  })
})
