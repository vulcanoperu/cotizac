import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { enterApp, tap } from './helpers'

const next = (page: Page) => page.getByRole('button', { name: 'Continuar' }).click()

async function audit(page: Page) {
  await page.waitForTimeout(700) // animaciones de entrada
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(r.violations.map((v) => v.id)).toEqual([])
}

test('primera vez: el inicio guía del negocio al cliente, al producto y a la primera cotización', async ({ page }, info) => {
  const db = await enterApp(page, { empty: true })
  await page.goto('/')
  const guide = page.getByRole('region', { name: 'Haz tu primera cotización en 4 pasos' })
  const current = guide.locator('[aria-current="step"]')
  await expect(guide).toContainText('Se llena una sola vez.')
  await expect(current).toContainText('Negocio')
  await expect(guide.getByRole('heading', { name: 'Llena los datos de tu negocio' })).toBeVisible()
  // Un solo botón: no hay forma de equivocarse
  await expect(guide.getByRole('link')).toHaveCount(1)
  await expect(guide.getByRole('button', { name: 'Crear cotización' })).toHaveCount(0)
  await expect(page.getByText('Mi actividad comercial')).toHaveCount(0)
  await audit(page)
  await page.screenshot({ path: info.outputPath('paso-1.png'), fullPage: true })

  // Paso 1: datos del negocio (sin RUC también vale: basta con revisarlos y guardar)
  await tap(guide.getByRole('link', { name: 'Llenar mis datos' }))
  await page.getByLabel('Nombre comercial').fill('Dulces Rosa')
  await page.getByLabel('Dirección').fill('Av. Arequipa 123, Lima')
  await tap(page.getByRole('button', { name: 'Guardar y volver' }))
  await expect(current).toContainText('Cliente')
  expect(db.company).toMatchObject({ trade_name: 'Dulces Rosa', address: 'Av. Arequipa 123, Lima' })

  // Paso 2: al guardar el cliente se vuelve al inicio
  await tap(guide.getByRole('link', { name: 'Agregar cliente' }))
  await expect(page.getByRole('heading', { name: 'Agregar cliente' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Volver al inicio/ })).toBeVisible()
  await tap(page.getByRole('button', { name: /No tengo su DNI/ }))
  await page.getByLabel('Nombre completo').fill('Pedro Sánchez')
  await next(page)
  await page.getByRole('button', { name: 'Guardar y volver' }).click()

  // Paso 3: producto
  await expect(current).toContainText('Producto')
  await expect(guide).toContainText('Paso 2: Cliente (listo)')
  await audit(page)
  await page.screenshot({ path: info.outputPath('paso-2.png'), fullPage: true })
  await tap(guide.getByRole('link', { name: 'Agregar producto' }))
  await expect(page.getByRole('heading', { name: 'Agregar producto' })).toBeVisible()
  await page.getByLabel(/^Nombre/).fill('Torta de chocolate')
  await next(page)
  await page.getByLabel(/^Precio/).fill('80')
  await next(page)
  await page.getByRole('button', { name: 'Guardar producto' }).click()

  // Paso 4: cotización
  await expect(current).toContainText('Cotización')
  await audit(page)
  await page.screenshot({ path: info.outputPath('paso-3.png'), fullPage: true })
  await tap(guide.getByRole('button', { name: 'Crear cotización' }))
  await tap(page.getByRole('button', { name: /Pedro Sánchez/ }))
  await next(page)
  await tap(page.getByRole('button', { name: 'Agregar Torta de chocolate' }))
  await page.getByRole('button', { name: /^Revisar/ }).filter({ visible: true }).first().click()
  await page.getByRole('button', { name: 'Emitir cotización' }).click()
  await expect(page.getByRole('heading', { name: '¡Tu cotización está lista!' })).toBeVisible()
  expect(db.quotations).toHaveLength(1)

  // Con la primera cotización hecha, vuelve el inicio de siempre
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Mi actividad comercial' })).toBeVisible()
  await expect(guide).toHaveCount(0)
})

test('con cotizaciones y datos del negocio incompletos, el inicio avisa qué falta', async ({ page }, info) => {
  const db = await enterApp(page)
  db.quotations.push({ id: 'borrador', status: 'draft', number: null, issued_at: null, archived_at: null })
  await page.goto('/')
  const notice = page.getByRole('region', { name: 'Completa los datos de tu negocio' })
  await expect(notice).toContainText('Falta: razón social, RUC, dirección y teléfono o correo.')
  await audit(page)
  await page.screenshot({ path: info.outputPath('aviso.png') })
  await tap(notice.getByRole('link', { name: 'Completar datos' }))
  // Un negocio sin RUC guarda lo que tiene y no se le insiste más.
  await page.getByLabel('Teléfono').fill('987654321')
  await tap(page.getByRole('button', { name: 'Guardar y volver' }))
  await expect(page.getByRole('region', { name: 'Mi actividad comercial' })).toBeVisible()
  await expect(notice).toHaveCount(0)
})
