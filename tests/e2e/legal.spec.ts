import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { installFakeSupabase } from './fakeSupabase'

/** Privacidad y Condiciones: públicas (sin iniciar sesión), enlazadas desde el acceso y accesibles (D-31). */
for (const [path, title] of [
  ['/privacidad', 'Política de Privacidad'],
  ['/terminos', 'Condiciones del Servicio'],
] as const) {
  test(`${title} se lee sin iniciar sesión y sin problemas de accesibilidad`, async ({ page }) => {
    await installFakeSupabase(page)
    await page.goto('/login')
    await page.evaluate(() => localStorage.clear())
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${path}$`))
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([])
  })
}

test('el acceso y el registro enlazan a Privacidad y Condiciones', async ({ page }) => {
  await installFakeSupabase(page)
  await page.goto('/login')
  await page.evaluate(() => localStorage.clear())
  await page.goto('/registro')
  await expect(page.getByText('Al crear tu cuenta aceptas las')).toBeVisible()
  await page.getByRole('link', { name: 'Política de Privacidad' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Política de Privacidad' })).toBeVisible()
  await page.goto('/login')
  await page.getByRole('link', { name: 'Condiciones del servicio' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Condiciones del Servicio' })).toBeVisible()
})
