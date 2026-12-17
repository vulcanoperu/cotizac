import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { enterApp, tap } from './helpers'

const primary = () => getComputedStyle(document.documentElement).getPropertyValue('--c-primary').trim().toLowerCase()

const colorGroup = (page: Page) => page.getByRole('group', { name: 'Color de la app' })
/** Pulsa la muestra visible (el radio nativo está oculto, como en la app real). */
const pickColor = (page: Page, name: string) => tap(colorGroup(page).locator('label', { has: page.getByRole('radio', { name }) }))

test('color de la app: se aplica al instante, sigue al tema oscuro y se recuerda', async ({ page }) => {
  await enterApp(page)
  await page.goto('/configuracion')
  await tap(page.getByRole('link', { name: /Apariencia y accesibilidad/ }))
  await expect(page).toHaveURL(/\/configuracion\/apariencia$/)

  await expect(colorGroup(page).getByRole('radio', { name: 'Morado' })).toBeChecked()
  expect(await page.evaluate(primary)).toBe('#6854d9')

  await pickColor(page, 'Verde')
  await expect(colorGroup(page).getByRole('radio', { name: 'Verde' })).toBeChecked()
  await expect(colorGroup(page)).toContainText('Elegiste: Verde')
  await expect.poll(() => page.evaluate(primary)).toBe('#0f7a53')

  await tap(page.getByRole('radio', { name: 'Oscuro', exact: true }))
  await expect.poll(() => page.evaluate(primary)).toBe('#5fd3a6')

  await page.reload()
  await expect(colorGroup(page).getByRole('radio', { name: 'Verde' })).toBeChecked()
  await expect.poll(() => page.evaluate(primary)).toBe('#5fd3a6')

  // Volver al morado deja los tokens de la hoja de estilos
  await tap(page.getByRole('radio', { name: 'Claro', exact: true }))
  await pickColor(page, 'Morado')
  await expect.poll(() => page.evaluate(primary)).toBe('#6854d9')
})

test('color personalizado: selector completo y código, con ajuste de legibilidad', async ({ page }) => {
  await enterApp(page)
  await page.goto('/configuracion/apariencia')
  await expect(page.getByLabel('Tu color')).toHaveCount(0)

  await pickColor(page, 'Personalizado')
  await expect(colorGroup(page)).toContainText('Elegiste: Personalizado')

  // Escribir el código lo aplica al instante
  const code = page.getByLabel('Código del color')
  await code.fill('#1565C0')
  await expect.poll(() => page.evaluate(primary)).toBe('#1565c0')
  await expect(page.getByText(/Lo oscurecimos un poco/)).toHaveCount(0)

  // El selector del sistema también lo cambia (y actualiza el código)
  await page.getByLabel('Tu color').fill('#ffeb3b')
  await expect(code).toHaveValue('#FFEB3B')
  await expect(page.getByRole('status').filter({ hasText: 'Lo oscurecimos un poco' })).toBeVisible()
  await expect.poll(() => page.evaluate(primary)).not.toBe('#ffeb3b')
  const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(a11y.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])

  // Código inválido: aviso claro y el color anterior se mantiene
  await code.fill('#12')
  await code.press('Enter')
  await expect(page.getByText('Escribe un código como #E91E63')).toBeVisible()

  await code.fill('#2e7d32')
  await code.press('Enter')
  await expect.poll(() => page.evaluate(primary)).toBe('#2e7d32')

  await page.reload()
  await expect(colorGroup(page).getByRole('radio', { name: 'Personalizado' })).toBeChecked()
  await expect(page.getByLabel('Código del color')).toHaveValue('#2E7D32')
  await expect.poll(() => page.evaluate(primary)).toBe('#2e7d32')
})
