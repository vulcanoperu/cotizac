// @vitest-environment node
/**
 * Aislamiento entre empresas, privilegios y registro por invitación.
 * Dos negocios A y B: con la sesión de B se intenta leer y modificar datos de A
 * por id directo, insertando company_id ajeno y llamando RPC con ids ajenos.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, pgError, type TestDb } from './harness'

let db: TestDb
let A: { userId: string; companyId: string }
let B: { userId: string; companyId: string }
let clientA: string
let quotationA: string
let draftA: string

const draft = (clientId: string, over: Record<string, unknown> = {}) =>
  JSON.stringify({
    quotationId: null,
    clientId,
    currency: 'PEN',
    taxMode: 'excluded',
    taxRate: '18',
    lines: [{ productId: null, name: 'Banner', description: '', unit: 'unidad', quantity: '2', unitPrice: '45.50', discountType: 'percent', discountValue: '0' }],
    globalDiscountType: 'percent',
    globalDiscountValue: '0',
    issueDate: '2026-12-06',
    validUntil: '2026-12-21',
    terms: '',
    paymentMethod: '',
    notes: '',
    ...over,
  })

beforeAll(async () => {
  db = await createTestDb()
  A = await db.signUp('ana@negocio-a.pe', 'Ana Quispe')
  B = await db.signUp('beto@negocio-b.pe', 'Beto Rojas')
  await db.as(A.userId, async () => {
    const [c] = (await db.pg.query<{ id: string }>(`insert into clients (company_id, kind, name) values ($1, 'person', 'Cliente de A') returning id`, [A.companyId])).rows
    clientA = c!.id
    const [q] = (await db.pg.query<{ id: string }>(`select issue_quotation($1::jsonb) as id`, [draft(clientA)])).rows
    quotationA = q!.id
    const [d] = (await db.pg.query<{ id: string }>(`select save_quotation_draft($1::jsonb) as id`, [draft(clientA)])).rows
    draftA = d!.id
  })
})

describe('registro abierto (D-30) y por invitación', () => {
  const subscriptionOf = async (email: string) => {
    const [s] = await db.admin<{ plan_code: string; status: string; days: number }>(
      `select s.plan_code, s.status, round(extract(epoch from s.current_period_end - s.current_period_start) / 86400) as days
       from auth.users u join company_members m on m.user_id = u.id join subscriptions s on s.company_id = m.company_id
       where u.email = $1`,
      [email],
    )
    return s && { ...s, days: Number(s.days) }
  }

  it('sin invitación, cualquiera se registra y empieza con 30 días de prueba del plan Básico', async () => {
    await db.admin(`insert into auth.users (email, raw_user_meta_data) values ('nuevo@gmail.com', '{"name": "Luis Paz"}')`)
    expect(await subscriptionOf('nuevo@gmail.com')).toEqual({ plan_code: 'basic', status: 'trial', days: 30 })
    const [p] = await db.admin<{ full_name: string }>(`select p.full_name from profiles p join auth.users u on u.id = p.id where u.email = 'nuevo@gmail.com'`)
    expect(p!.full_name).toBe('Luis Paz')
  })

  it('una invitación vigente da su plan y sus días de prueba, y queda usada', async () => {
    await db.admin(`insert into invitations (email, plan_code, trial_days) values ('especial@negocio.pe', 'pro', 60)`)
    await db.admin(`insert into auth.users (email) values ('especial@negocio.pe')`)
    expect(await subscriptionOf('especial@negocio.pe')).toEqual({ plan_code: 'pro', status: 'trial', days: 60 })
    const [inv] = await db.admin<{ used_at: string | null }>(`select used_at from invitations where email = 'especial@negocio.pe'`)
    expect(inv!.used_at).not.toBeNull()
  })

  it('una invitación vencida no se usa: se registra con lo normal', async () => {
    await db.admin(`insert into invitations (email, plan_code, expires_at) values ('vencida@negocio.pe', 'pro', now() - interval '1 day')`)
    await db.admin(`insert into auth.users (email) values ('vencida@negocio.pe')`)
    expect(await subscriptionOf('vencida@negocio.pe')).toMatchObject({ plan_code: 'basic', days: 30 })
  })

  it('con el interruptor "solo con invitación" vuelve a exigir una invitación vigente', async () => {
    await db.admin(`update private.signup_config set invite_only = true`)
    try {
      expect(await pgError(db.admin(`insert into auth.users (email) values ('intruso@correo.pe')`))).toContain('invitation_required')
      await db.admin(`insert into invitations (email, expires_at) values ('tarde@correo.pe', now() - interval '1 day')`)
      expect(await pgError(db.admin(`insert into auth.users (email) values ('tarde@correo.pe')`))).toContain('invitation_required')
      // La invitación de Ana ya se usó: no sirve dos veces.
      expect(await pgError(db.admin(`insert into auth.users (email) values ('ana@negocio-a.pe')`))).toContain('invitation_required')
    } finally {
      await db.admin(`update private.signup_config set invite_only = false`)
    }
  })

  it('nadie desde la app puede ver ni cambiar el interruptor', async () => {
    expect(await pgError(db.as(A.userId, () => db.pg.query(`select * from private.signup_config`)))).toMatch(/permission denied/)
    expect(await pgError(db.as(A.userId, () => db.pg.query(`update private.signup_config set invite_only = true`)))).toMatch(/permission denied/)
    expect(await pgError(db.as(null, () => db.pg.query(`select * from private.signup_config`)))).toMatch(/permission denied/)
  })

  it('crea perfil, empresa, configuración, prueba gratuita y marca la invitación como usada', async () => {
    const [p] = await db.admin<{ full_name: string; onboarded_at: string | null }>(`select full_name, onboarded_at from profiles where id = $1`, [A.userId])
    expect(p).toEqual({ full_name: 'Ana Quispe', onboarded_at: null })
    const [s] = await db.admin<{ status: string; plan_code: string; days: number }>(
      `select status, plan_code, round(extract(epoch from current_period_end - current_period_start) / 86400) as days from subscriptions where company_id = $1`,
      [A.companyId],
    )
    expect(s).toMatchObject({ status: 'trial', plan_code: 'basic' })
    expect(Number(s!.days)).toBe(30)
    const [inv] = await db.admin<{ used_by: string }>(`select used_by from invitations where email = 'ana@negocio-a.pe'`)
    expect(inv!.used_by).toBe(A.userId)
    expect(await db.admin(`select 1 from company_settings where company_id = $1`, [A.companyId])).toHaveLength(1)
  })
})

describe('aislamiento entre empresas (sesión de B contra datos de A)', () => {
  const asB = <T,>(fn: () => Promise<T>) => db.as(B.userId, fn)
  const rowsB = (sql: string, params: unknown[] = []) => asB(async () => (await db.pg.query(sql, params)).rows)

  it('no ve clientes, cotizaciones, ítems, historial ni la empresa de A', async () => {
    expect(await rowsB(`select * from clients where id = $1`, [clientA])).toHaveLength(0)
    expect(await rowsB(`select * from quotations where company_id = $1`, [A.companyId])).toHaveLength(0)
    expect(await rowsB(`select * from quotation_items where quotation_id = $1`, [quotationA])).toHaveLength(0)
    expect(await rowsB(`select * from quotation_status_history where quotation_id = $1`, [quotationA])).toHaveLength(0)
    expect(await rowsB(`select * from companies where id = $1`, [A.companyId])).toHaveLength(0)
    expect(await rowsB(`select * from company_settings where company_id = $1`, [A.companyId])).toHaveLength(0)
    expect(await rowsB(`select * from subscriptions where company_id = $1`, [A.companyId])).toHaveLength(0)
    expect(await rowsB(`select * from usage_counters where company_id = $1`, [A.companyId])).toHaveLength(0)
    expect(await rowsB(`select * from profiles where id = $1`, [A.userId])).toHaveLength(0)
    expect(await rowsB(`select * from company_members where company_id = $1`, [A.companyId])).toHaveLength(0)
  })

  it('solo ve lo suyo al listar sin filtros', async () => {
    const companies = await rowsB(`select id from companies`)
    expect(companies).toEqual([{ id: B.companyId }])
    expect(await rowsB(`select * from quotations`)).toHaveLength(0)
  })

  it('no puede insertar con el company_id de A', async () => {
    expect(await pgError(rowsB(`insert into clients (company_id, kind, name) values ($1, 'person', 'Infiltrado')`, [A.companyId]))).toMatch(/row-level security/)
    expect(await pgError(rowsB(`insert into products (company_id, kind, name, unit, unit_price, currency) values ($1, 'product', 'X', 'unidad', 1, 'PEN')`, [A.companyId]))).toMatch(
      /row-level security/,
    )
  })

  it('no puede modificar datos de A (0 filas afectadas)', async () => {
    await rowsB(`update clients set name = 'Hackeado' where id = $1`, [clientA])
    await rowsB(`update companies set trade_name = 'Hackeado' where id = $1`, [A.companyId])
    await rowsB(`update company_settings set number_prefix = 'X-' where company_id = $1`, [A.companyId])
    const [c] = await db.admin<{ name: string }>(`select name from clients where id = $1`, [clientA])
    const [co] = await db.admin<{ trade_name: string }>(`select trade_name from companies where id = $1`, [A.companyId])
    const [s] = await db.admin<{ number_prefix: string }>(`select number_prefix from company_settings where company_id = $1`, [A.companyId])
    expect(c!.name).toBe('Cliente de A')
    expect(co!.trade_name).toBe('')
    expect(s!.number_prefix).toBe('COT-')
  })

  it('las RPC rechazan ids de A', async () => {
    expect(await pgError(rowsB(`select issue_quotation($1::jsonb)`, [draft(clientA)]))).toContain('invalid_client')
    expect(await pgError(rowsB(`select save_quotation_draft($1::jsonb)`, [draft(clientA)]))).toContain('invalid_client')
    expect(await pgError(rowsB(`select change_quotation_status($1, 'accepted')`, [quotationA]))).toContain('not_found')
    expect(await pgError(rowsB(`select duplicate_quotation($1)`, [quotationA]))).toContain('not_found')
    // Reemplazar el borrador de A desde B: el cliente de B no sirve en la empresa de A.
    const clientB = await asB(async () => (await db.pg.query<{ id: string }>(`insert into clients (company_id, kind, name) values ($1, 'person', 'Cliente de B') returning id`, [B.companyId])).rows[0]!.id)
    expect(await pgError(rowsB(`select save_quotation_draft($1::jsonb)`, [draft(clientB, { quotationId: draftA })]))).toContain('not_found')
    // Borrar el borrador de A desde B no hace nada.
    await rowsB(`select delete_quotation_draft($1)`, [draftA])
    expect(await db.admin(`select 1 from quotations where id = $1`, [draftA])).toHaveLength(1)
  })

  it('no puede leer ni subir logotipos en la carpeta de A', async () => {
    await db.as(A.userId, () => db.pg.query(`insert into storage.objects (bucket_id, name) values ('logos', $1)`, [`${A.companyId}/logo-a.png`]))
    expect(await rowsB(`select * from storage.objects where name like $1`, [`${A.companyId}/%`])).toHaveLength(0)
    expect(await pgError(rowsB(`insert into storage.objects (bucket_id, name) values ('logos', $1)`, [`${A.companyId}/intruso.png`]))).toMatch(/row-level security/)
    expect(await pgError(rowsB(`insert into storage.objects (bucket_id, name) values ('logos', 'sin-carpeta.png')`))).toMatch(/row-level security/)
    // Y no puede apuntar su logotipo a la carpeta de A.
    expect(await pgError(rowsB(`update companies set logo_path = $1 where id = $2`, [`${A.companyId}/logo-a.png`, B.companyId]))).toMatch(/check constraint/)
  })
})

describe('privilegios: lo que nadie puede hacer desde el cliente', () => {
  const rowsA = (sql: string, params: unknown[] = []) => db.as(A.userId, async () => (await db.pg.query(sql, params)).rows)

  it('anónimo no puede leer nada', async () => {
    for (const table of ['clients', 'products', 'quotations', 'companies', 'profiles', 'plans', 'invitations', 'subscriptions']) {
      expect(await pgError(db.as(null, () => db.pg.query(`select * from ${table}`)))).toMatch(/permission denied/)
    }
    expect(await pgError(db.as(null, () => db.pg.query(`select get_home_counts()`)))).toMatch(/permission denied/)
  })

  it('no puede volverse administrador ni cambiar su suscripción o el plan', async () => {
    expect(await pgError(rowsA(`update profiles set is_platform_admin = true where id = $1`, [A.userId]))).toMatch(/permission denied/)
    expect(await pgError(rowsA(`update subscriptions set status = 'active', current_period_end = now() + interval '10 years'`))).toMatch(/permission denied/)
    expect(await pgError(rowsA(`update plans set max_clients = 99999`))).toMatch(/permission denied/)
    expect(await pgError(rowsA(`update usage_counters set quotes_issued = 0`))).toMatch(/permission denied/)
  })

  it('no puede leer invitaciones ni contadores de numeración', async () => {
    expect(await pgError(rowsA(`select * from invitations`))).toMatch(/permission denied/)
    expect(await pgError(rowsA(`select * from quotation_counters`))).toMatch(/permission denied/)
  })

  it('no puede escribir cotizaciones directamente (solo por RPC)', async () => {
    expect(await pgError(rowsA(`update quotations set total = 1 where id = $1`, [quotationA]))).toMatch(/permission denied/)
    expect(await pgError(rowsA(`delete from quotations where id = $1`, [quotationA]))).toMatch(/permission denied/)
    expect(await pgError(rowsA(`update quotation_items set line_total = 0`))).toMatch(/permission denied/)
    expect(await pgError(rowsA(`insert into quotation_status_history (quotation_id, company_id, status) values ($1, $2, 'accepted')`, [quotationA, A.companyId]))).toMatch(
      /permission denied/,
    )
  })

  it('no puede mover un cliente a otra empresa ni borrarlo', async () => {
    expect(await pgError(rowsA(`update clients set company_id = $1 where id = $2`, [B.companyId, clientA]))).toMatch(/permission denied/)
    expect(await pgError(rowsA(`delete from clients where id = $1`, [clientA]))).toMatch(/permission denied/)
  })

  it('no puede llamar a las funciones internas', async () => {
    expect(await pgError(rowsA(`select private.upsert_draft($1, $2::jsonb)`, [B.companyId, draft(clientA)]))).toMatch(/permission denied/)
    expect(await pgError(rowsA(`select private.current_company_id()`))).toMatch(/permission denied/)
  })
})
