import { expect, test, type Page } from '@playwright/test'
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
