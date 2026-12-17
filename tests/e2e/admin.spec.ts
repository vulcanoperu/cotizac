import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { adminAccount, createFakeDb, installFakeSupabase, signInAs, type FakeDb } from './fakeSupabase'
import { tap } from './helpers'

/** Panel de administración (D-32). La seguridad real se prueba en tests/db/admin.test.ts. */

const DAY = 86_400_000

async function enterAsAdmin(page: Page, admin = true): Promise<FakeDb> {
  const db = createFakeDb()
  if (admin) db.admins.push(db.users[0]!.id)
  db.accounts.push(
    adminAccount({ tradeName: 'Ferretería El Sol', ownerName: 'Pedro Quispe', ownerEmail: 'pedro@correo.com' }),
    adminAccount({
      tradeName: 'Bodega Doña Carmen',
      ruc: '10456789012',
      ownerName: 'Carmen Ríos',
      ownerEmail: 'carmen@correo.com',
      periodEnd: new Date(Date.now() - 3 * DAY).toISOString(),
      createdAt: new Date(Date.now() - 40 * DAY).toISOString(),
    }),
  )
  await installFakeSupabase(page, db)
  await signInAs(page, db.users[0])
  return db
}

async function axe(page: Page) {
  await page.waitForTimeout(700) // datos + animaciones de entrada (el contraste se mide con la opacidad final)
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
}

test('quien no es administrador no ve el enlace ni el panel', async ({ page }) => {
  await enterAsAdmin(page, false)
  await page.goto('/configuracion')
  await expect(page.getByRole('heading', { name: 'Configuración', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: /Administración/ })).toHaveCount(0)
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Esta sección es solo para administradores' })).toBeVisible()
  await expect(page.getByText('Ferretería El Sol')).toHaveCount(0)
})

test('lista de cuentas: resumen, buscar y filtrar por estado', async ({ page }) => {
  await enterAsAdmin(page)
  await page.goto('/configuracion')
  await tap(page.getByRole('link', { name: /Administración/ }))
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByRole('heading', { name: 'Administración', level: 1 })).toBeVisible()

  const list = page.getByRole('list', { name: 'Lista de cuentas' })
  await expect(list.getByRole('link')).toHaveCount(2)
  // La cuenta cuya prueba terminó aparece como vencida aunque nadie la haya actualizado.
  await expect(list.getByRole('link', { name: /Bodega Doña Carmen/ })).toContainText('Vencido')
  await expect(list.getByRole('link', { name: /Ferretería El Sol/ })).toContainText('En prueba')

  await page.getByRole('searchbox', { name: 'Buscar cuentas' }).fill('carmen@')
  await expect(list.getByRole('link')).toHaveCount(1)
  await expect(list.getByRole('link', { name: /Bodega Doña Carmen/ })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar cuentas' }).fill('')

  await tap(page.getByRole('radio', { name: 'Vencidas' }))
  await expect(page).toHaveURL(/estado=expired/)
  await expect(list.getByRole('link')).toHaveCount(1)
  await expect(list.getByRole('link', { name: /Bodega Doña Carmen/ })).toBeVisible()
  await axe(page)
})

test('activar un plan pagado, regalar días y suspender una cuenta', async ({ page }) => {
  const db = await enterAsAdmin(page)
  const carmen = db.accounts[1]!
  await page.goto('/admin')
  await tap(page.getByRole('link', { name: /Bodega Doña Carmen/ }))
  await expect(page.getByRole('heading', { name: 'Bodega Doña Carmen', level: 1 })).toBeVisible()
  await expect(page.getByText('carmen@correo.com')).toBeVisible()
  await axe(page)

  // Activar el plan Profesional por 3 meses: el monto sugerido es el precio del plan.
  await tap(page.getByRole('radio', { name: 'Profesional' }))
  await tap(page.getByRole('radio', { name: '3 meses' }))
  await expect(page.getByLabel('Monto cobrado')).toHaveValue('60.00')
  await tap(page.getByRole('radio', { name: 'Yape' }))
  await page.getByLabel('N.° de operación').fill('778899')
  await tap(page.getByRole('button', { name: 'Activar plan' }))
  const confirm = page.getByRole('group', { name: 'Confirmar activación del plan' })
  await expect(confirm).toContainText('¿Activar el plan Profesional para Bodega Doña Carmen?')
  await tap(confirm.getByRole('button', { name: 'Sí, activar' }))
  await expect(page.getByText('Plan activado')).toBeVisible()

  expect(carmen.status).toBe('active')
  expect(carmen.planCode).toBe('pro')
  expect(carmen.payments[0]).toMatchObject({ amount: '60.00', method: 'yape', reference: '778899', months: 3 })
  // Vencida: los 3 meses cuentan desde hoy.
  const months = (new Date(carmen.periodEnd).getTime() - Date.now()) / DAY
  expect(months).toBeGreaterThan(85)
  expect(months).toBeLessThan(95)

  const payments = page.getByRole('region', { name: 'Pagos' })
  await expect(payments).toContainText('Plan Profesional · 3 meses')
  await expect(payments).toContainText('Operación 778899')
  await expect(page.getByRole('region', { name: 'Historial de cambios' })).toContainText('Activó el plan Profesional por 3 meses')

  // Regalar 7 días
  const before = new Date(carmen.periodEnd).getTime()
  await tap(page.getByRole('radio', { name: '7 días' }))
  await tap(page.getByRole('button', { name: 'Regalar 7 días' }))
  await expect(page.getByText('Regalaste 7 días')).toBeVisible()
  expect(Math.round((new Date(carmen.periodEnd).getTime() - before) / DAY)).toBe(7)

  // Suspender (con confirmación en la página) y reactivar
  await tap(page.getByRole('button', { name: 'Suspender cuenta' }))
  await tap(page.getByRole('group', { name: 'Confirmar suspensión' }).getByRole('button', { name: 'Sí, suspender' }))
  await expect(page.getByText('Cuenta suspendida', { exact: true }).first()).toBeVisible()
  expect(carmen.status).toBe('suspended')
  await expect(page.getByRole('button', { name: 'Regalar 7 días' })).toBeDisabled()

  await tap(page.getByRole('button', { name: 'Reactivar cuenta' }))
  await tap(page.getByRole('group', { name: 'Confirmar reactivación' }).getByRole('button', { name: 'Sí, reactivar' }))
  await expect(page.getByText('Cuenta reactivada')).toBeVisible()
  expect(carmen.status).toBe('active')

  // Volver a la lista: el resumen se actualizó
  await tap(page.getByRole('link', { name: 'Administración' }).first())
  await expect(page.getByRole('list', { name: 'Lista de cuentas' }).getByRole('link', { name: /Bodega Doña Carmen/ })).toContainText('Pagado')
})

test('el monto vacío no deja activar el plan', async ({ page }) => {
  const db = await enterAsAdmin(page)
  await page.goto(`/admin/cuentas/${db.accounts[0]!.companyId}`)
  await expect(page.getByRole('heading', { name: 'Ferretería El Sol', level: 1 })).toBeVisible()
  await page.getByLabel('Monto cobrado').fill('')
  await tap(page.getByRole('button', { name: 'Activar plan' }))
  await expect(page.getByText('Escribe el monto cobrado (0 si es una cortesía).')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Confirmar activación del plan' })).toHaveCount(0)
  expect(db.accounts[0]!.payments).toHaveLength(0)
})
