import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { enterApp, tap } from './helpers'

async function audit(page: Page) {
  await page.waitForTimeout(700) // animaciones de entrada
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(r.violations.map((v) => v.id)).toEqual([])
}

const next = (page: Page) => page.getByRole('button', { name: 'Continuar' }).click()
const review = (page: Page) => page.getByRole('button', { name: /^Revisar/ }).filter({ visible: true }).first().click()

test('en blanco: se cotiza escribiendo todo a mano, sin registrar cliente ni producto', async ({ page }, info) => {
  const db = await enterApp(page, { empty: true })
  await page.goto('/')
  await tap(page.getByRole('button', { name: 'Haz una cotización en blanco' }))

  // Paso 1: cliente a mano; el nombre es obligatorio y los datos opcionales se revisan
  await expect(page.getByRole('heading', { name: 'Cotización en blanco' })).toBeVisible()
  await next(page)
  await expect(page.getByText('Escribe el nombre de tu cliente.')).toBeVisible()
  await page.getByLabel('Nombre de tu cliente').fill('Rosa Pérez')
  await tap(page.getByRole('button', { name: /Más datos/ }))
  await page.getByLabel('DNI o RUC').fill('4567')
  await next(page)
  await expect(page.getByText('El DNI tiene 8 números y el RUC, 11.')).toBeVisible()
  await page.getByLabel('DNI o RUC').press('End')
  await page.keyboard.type('8912') // sin perder el foco al corregir
  await expect(page.getByLabel('DNI o RUC')).toHaveValue('45678912')
  await audit(page)
  await page.screenshot({ path: info.outputPath('cliente.png'), fullPage: true })
  await next(page)

  // Paso 2: un ítem listo para llenar, sin catálogo; no deja olvidar el precio
  await expect(page.getByRole('heading', { name: '¿Qué deseas cotizar?' })).toBeVisible()
  await expect(page.getByText('Agrega desde tu catálogo')).toHaveCount(0)
  await page.getByLabel('Descripción del ítem 1').fill('Pintado de sala')
  await review(page)
  await expect(page.getByText('Falta el precio de este ítem.')).toBeVisible()
  await page.getByLabel('Precio por unidad').fill('100')
  await tap(page.getByRole('button', { name: 'Agregar otro ítem' }))
  await page.getByLabel('Descripción del ítem 2').fill('Materiales')
  await page.getByLabel('Precio por unidad').nth(1).fill('50')
  await audit(page)
  await page.screenshot({ path: info.outputPath('items.png'), fullPage: true })
  await review(page)

  // Paso 3: 150 + IGV = 177
  const doc = page.getByRole('article', { name: 'Vista previa del documento' })
  await expect(doc).toContainText('Rosa Pérez')
  await expect(doc).toContainText('DNI 45678912')
  await expect(doc).toContainText('S/ 177.00')
  await page.getByRole('button', { name: 'Emitir cotización' }).click()
  await expect(page.getByRole('heading', { name: '¡Tu cotización está lista!' })).toBeVisible()
  expect(db.quotations[0]).toMatchObject({ status: 'issued', total: '177.00', client_id: null, client_name: 'Rosa Pérez' })
  expect(db.clients).toHaveLength(0)
  expect(db.products).toHaveLength(0)

  // Se puede editar después, con el mismo formulario
  await page.goto(`/cotizaciones/${db.quotations[0]!.id as string}`)
  await tap(page.getByRole('button', { name: 'Editar cotización' }))
  await tap(page.getByRole('button', { name: 'Volver al paso 1: Cliente' }))
  await expect(page.getByLabel('Nombre de tu cliente')).toHaveValue('Rosa Pérez')
  await page.getByLabel('Nombre de tu cliente').fill('Rosa Pérez Ríos')
  await next(page)
  await review(page)
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('Rosa Pérez Ríos').first()).toBeVisible()
  expect(db.quotations[0]).toMatchObject({ number: 'COT-0001', client_name: 'Rosa Pérez Ríos' })
})

test('en blanco: se puede cambiar a un cliente guardado; a medio hacer, el inicio ofrece continuarla', async ({ page }, info) => {
  const db = await enterApp(page)
  db.quotations.push({ id: 'borrador', status: 'draft', number: null, issued_at: null, archived_at: null })
  await page.goto('/')
  await expect(page.getByText('Mi actividad comercial')).toBeVisible()
  await audit(page)
  await page.screenshot({ path: info.outputPath('inicio.png') })
  await tap(page.getByRole('button', { name: 'Haz una cotización en blanco' }))
  await page.getByLabel('Nombre de tu cliente').fill('Pedro')

  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Haz una cotización en blanco' })).toHaveCount(0)
  await tap(page.getByRole('button', { name: 'Continuar cotización' }))
  await tap(page.getByRole('button', { name: 'Volver al paso 1: Cliente' }))
  await expect(page.getByLabel('Nombre de tu cliente')).toHaveValue('Pedro')

  await tap(page.getByRole('button', { name: 'Elegir un cliente guardado' }))
  await tap(page.getByRole('button', { name: /Lucía Flores Paredes/ }))
  await next(page)
  await expect(page.getByText('Agrega desde tu catálogo')).toBeVisible()
  await expect(page.getByText('Aún no agregaste nada')).toBeVisible()
})
