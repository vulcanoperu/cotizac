import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { installFakeSupabase } from './fakeSupabase'
import { enterApp } from './helpers'

const PAGES = [
  '/',
  '/clientes',
  '/clientes/nuevo',
  '/productos',
  '/productos/nuevo',
  '/productos/categorias',
  '/cotizaciones',
  '/cotizaciones/nueva/cliente',
  '/cotizaciones/nueva/productos',
  '/configuracion',
  '/configuracion/negocio',
  '/configuracion/cotizaciones',
  '/configuracion/apariencia',
  '/mi-plan',
  '/ayuda',
]

test('login sin violaciones WCAG A/AA detectables', async ({ page }) => {
  await installFakeSupabase(page)
  await page.goto('/login')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
})

for (const path of PAGES) {
  test(`a11y ${path}`, async ({ page }) => {
    await enterApp(page)
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForTimeout(700) // datos + animaciones de entrada
    // Reflow (WCAG 1.4.10): sin desplazamiento horizontal
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, 'la página no debe desbordarse horizontalmente').toBeLessThanOrEqual(1)
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([])
  })
}
