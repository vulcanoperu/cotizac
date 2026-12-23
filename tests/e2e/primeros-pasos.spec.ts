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

test('primera vez: el inicio guía de cliente a producto y a la primera cotización', async ({ page }, info) => {
  const db = await enterApp(page, { empty: true })
  await page.goto('/')
  const guide = page.getByRole('region', { name: 'Haz tu primera cotización en 3 pasos' })
  const current = guide.locator('[aria-current="step"]')
  await expect(guide).toContainText('Solo los registras una vez.')
  await expect(current).toContainText('Agrega un cliente')
  await expect(guide.getByRole('button', { name: 'Crear cotización' })).toHaveCount(0)
  await expect(page.getByText('Mi actividad comercial')).toHaveCount(0)
  await audit(page)
  await page.screenshot({ path: info.outputPath('paso-1.png'), fullPage: true })

  // Paso 1: al guardar el cliente se vuelve al inicio
  await tap(guide.getByRole('link', { name: 'Agregar cliente' }))
  await expect(page.getByRole('heading', { name: 'Agregar cliente' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Volver al inicio/ })).toBeVisible()
  await tap(page.getByRole('button', { name: /No tengo su DNI/ }))
  await page.getByLabel('Nombre completo').fill('Pedro Sánchez')
  await next(page)
  await page.getByRole('button', { name: 'Guardar y volver' }).click()

  // Paso 2: producto
  await expect(current).toContainText('Agrega un producto o servicio')
  await expect(guide).toContainText('Paso 1 · Listo')
  await audit(page)
  await page.screenshot({ path: info.outputPath('paso-2.png'), fullPage: true })
  await tap(guide.getByRole('link', { name: 'Agregar producto' }))
  await expect(page.getByRole('heading', { name: 'Agregar producto' })).toBeVisible()
  await page.getByLabel(/^Nombre/).fill('Torta de chocolate')
  await next(page)
  await page.getByLabel(/^Precio/).fill('80')
  await next(page)
  await page.getByRole('button', { name: 'Guardar producto' }).click()

  // Paso 3: cotización
  await expect(current).toContainText('Crea tu cotización')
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
