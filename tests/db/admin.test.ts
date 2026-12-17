// @vitest-environment node
/**
 * Panel de administración (D-32): solo un administrador de la plataforma puede ver
 * las cuentas, activar planes pagados, regalar días y suspender. Cada acción queda
 * registrada. Nadie puede volverse administrador desde la app.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, pgError, type TestDb } from './harness'

let db: TestDb
let admin: { userId: string; companyId: string }
let ana: { userId: string; companyId: string }
let beto: { userId: string; companyId: string }

const asAdmin = async <T,>(sql: string, params: unknown[] = []) =>
  db.as(admin.userId, async () => (await db.pg.query<{ r: T }>(sql, params)).rows[0]!.r)

const subscription = async (cid: string) => {
  const [s] = await db.admin<{ plan_code: string; status: string; days: number }>(
    `select plan_code, status, round(extract(epoch from current_period_end - now()) / 86400)::int as days from subscriptions where company_id = $1`,
    [cid],
  )
  return s!
}

beforeAll(async () => {
  db = await createTestDb()
  admin = await db.signUp('duena@cotiza.pe', 'Dueña de Cotiza')
  ana = await db.signUp('ana@negocio-a.pe', 'Ana Quispe')
  beto = await db.signUp('beto@negocio-b.pe', 'Beto Ramos')
  await db.admin(`update companies set trade_name = 'Imprenta Ana', ruc = '20123456786' where id = $1`, [ana.companyId])
  await db.admin(`update profiles set is_platform_admin = true where id = $1`, [admin.userId])
})

describe('solo administradores', () => {
  it('un usuario normal no puede usar ninguna función del panel', async () => {
    const asAna = (sql: string) => db.as(ana.userId, () => db.pg.query(sql))
    for (const sql of [
      `select admin_stats()`,
      `select admin_list_accounts()`,
      `select admin_get_account('${beto.companyId}')`,
      `select admin_grant_plan('${ana.companyId}', 'business', 12, '0', 'yape')`,
      `select admin_add_days('${ana.companyId}', 365)`,
      `select admin_set_suspended('${beto.companyId}', true)`,
    ]) {
      expect(await pgError(asAna(sql))).toContain('not_admin')
    }
    expect((await subscription(ana.companyId)).plan_code).toBe('basic')
  })

  it('un visitante sin sesión no puede llamarlas', async () => {
    expect(await pgError(db.as(null, () => db.pg.query(`select admin_stats()`)))).toMatch(/permission denied/)
  })

  it('nadie puede volverse administrador desde la app', async () => {
    expect(await pgError(db.as(ana.userId, () => db.pg.query(`update profiles set is_platform_admin = true where id = $1`, [ana.userId])))).toMatch(/permission denied/)
  })

  it('pagos y registro de acciones no se leen ni escriben directamente', async () => {
    for (const table of ['payments', 'admin_audit_log']) {
      expect(await pgError(db.as(ana.userId, () => db.pg.query(`select * from ${table}`)))).toMatch(/permission denied/)
      expect(await pgError(db.as(admin.userId, () => db.pg.query(`select * from ${table}`)))).toMatch(/permission denied/)
    }
  })
})

describe('cuentas', () => {
  it('lista con búsqueda por negocio, RUC, nombre o correo, y filtro por estado', async () => {
    const all = await asAdmin<{ total: number; rows: { ownerEmail: string; status: string; planCode: string }[] }>(`select admin_list_accounts() as r`)
    expect(all.total).toBe(3)
    expect(all.rows.every((r) => r.status === 'trial' && r.planCode === 'basic')).toBe(true)
    for (const q of ['imprenta', '20123456', 'quispe', 'ANA@NEGOCIO']) {
      const found = await asAdmin<{ total: number; rows: { ownerEmail: string }[] }>(`select admin_list_accounts($1) as r`, [q])
      expect(found.rows.map((r) => r.ownerEmail)).toEqual(['ana@negocio-a.pe'])
    }
    // "%" y "_" se buscan como texto, no como comodines.
    expect((await asAdmin<{ total: number }>(`select admin_list_accounts('%') as r`)).total).toBe(0)
    expect((await asAdmin<{ total: number }>(`select admin_list_accounts('', 'active') as r`)).total).toBe(0)
    expect(await pgError(db.as(admin.userId, () => db.pg.query(`select admin_list_accounts('', 'raro')`)))).toContain('invalid_status')
  })

  it('una prueba vencida se muestra como vencida', async () => {
    await db.admin(`update subscriptions set current_period_end = now() - interval '1 day' where company_id = $1`, [beto.companyId])
    const r = await asAdmin<{ rows: { ownerEmail: string }[] }>(`select admin_list_accounts('', 'expired') as r`)
    expect(r.rows.map((x) => x.ownerEmail)).toEqual(['beto@negocio-b.pe'])
  })
})

describe('activar un plan pagado', () => {
  it('desde una prueba: el plan cuenta desde hoy, se registra el pago y la acción', async () => {
    const acc = await asAdmin<{ planCode: string; status: string; payments: { amount: string; method: string; months: number; reference: string }[]; activity: { action: string; adminName: string }[] }>(
      `select admin_grant_plan($1, 'pro', 1, '20.00', 'yape', ' OP-123 ', 'Pagó por Yape') as r`,
      [ana.companyId],
    )
    expect(acc).toMatchObject({ planCode: 'pro', status: 'active' })
    expect(acc.payments).toEqual([expect.objectContaining({ amount: '20.00', method: 'yape', months: 1, reference: 'OP-123' })])
    expect(acc.activity[0]).toMatchObject({ action: 'grant_plan', adminName: 'Dueña de Cotiza' })
    const s = await subscription(ana.companyId)
    expect(s.status).toBe('active')
    expect(s.days).toBeGreaterThanOrEqual(28)
    expect(s.days).toBeLessThanOrEqual(31)
  })

  it('con un plan pagado vigente, los meses se suman al final (no pierde días)', async () => {
    const before = await subscription(ana.companyId)
    await asAdmin(`select admin_grant_plan($1, 'pro', 12, '200', 'transfer') as r`, [ana.companyId])
    const after = await subscription(ana.companyId)
    expect(after.days - before.days).toBeGreaterThanOrEqual(365)
    expect(after.days - before.days).toBeLessThanOrEqual(366)
  })

  it('al activarse, la cuenta vencida vuelve a poder trabajar', async () => {
    expect(await pgError(db.as(beto.userId, () => db.pg.query(`insert into clients (company_id, kind, name) values ($1, 'person', 'X')`, [beto.companyId])))).toContain('subscription_expired')
    await asAdmin(`select admin_grant_plan($1, 'basic', 1, '10', 'plin') as r`, [beto.companyId])
    await db.as(beto.userId, () => db.pg.query(`insert into clients (company_id, kind, name) values ($1, 'person', 'Cliente de Beto')`, [beto.companyId]))
  })

  it('valida plan, meses, método y que la cuenta exista; el monto nunca queda negativo', async () => {
    const call = (args: string) => pgError(db.as(admin.userId, () => db.pg.query(`select admin_grant_plan(${args})`)))
    expect(await call(`'${ana.companyId}', 'oro', 1, '10', 'yape'`)).toContain('invalid_plan')
    expect(await call(`'${ana.companyId}', 'basic', 0, '10', 'yape'`)).toContain('invalid_months')
    expect(await call(`'${ana.companyId}', 'basic', 1, '10', 'bitcoin'`)).toContain('invalid_method')
    expect(await call(`'00000000-0000-4000-8000-000000000999', 'basic', 1, '10', 'yape'`)).toContain('not_found')
    const acc = await asAdmin<{ payments: { amount: string }[] }>(`select admin_grant_plan($1, 'basic', 1, '-50', 'cash') as r`, [beto.companyId])
    expect(acc.payments[0]!.amount).toBe('0.00')
  })

  it('los ingresos del mes suman los pagos en soles', async () => {
    const stats = await asAdmin<{ revenueThisMonth: string; active: number; accounts: number }>(`select admin_stats() as r`)
    expect(stats.revenueThisMonth).toBe('230.00') // 20 + 200 + 10 + 0
    expect(stats).toMatchObject({ accounts: 3, active: 2 })
  })
})

describe('regalar días y suspender', () => {
  it('regalar días alarga el período y conserva el estado', async () => {
    const before = await subscription(admin.companyId)
    await asAdmin(`select admin_add_days($1, 15, 'Promoción') as r`, [admin.companyId])
    const after = await subscription(admin.companyId)
    expect(after).toMatchObject({ status: 'trial', plan_code: 'basic' })
    expect(after.days - before.days).toBe(15)
    expect(await pgError(db.as(admin.userId, () => db.pg.query(`select admin_add_days($1, 0)`, [admin.companyId])))).toContain('invalid_days')
  })

  it('suspender bloquea crear y editar (conserva los datos); reactivar devuelve el estado anterior', async () => {
    await asAdmin(`select admin_set_suspended($1, true, 'Sin pago') as r`, [ana.companyId])
    expect((await subscription(ana.companyId)).status).toBe('suspended')
    expect(await pgError(db.as(ana.userId, () => db.pg.query(`insert into clients (company_id, kind, name) values ($1, 'person', 'Y')`, [ana.companyId])))).toContain('subscription_expired')
    expect(await pgError(db.as(admin.userId, () => db.pg.query(`select admin_add_days($1, 5)`, [ana.companyId])))).toContain('account_suspended')

    const acc = await asAdmin<{ status: string; activity: { action: string }[] }>(`select admin_set_suspended($1, false) as r`, [ana.companyId])
    expect(acc.status).toBe('active')
    expect(acc.activity.map((a) => a.action).slice(0, 2)).toEqual(['reactivate', 'suspend'])
  })
})
