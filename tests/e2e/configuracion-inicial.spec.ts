import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { ROSA } from './fakeSupabase'
import { enterApp, tap } from './helpers'

/** Usuario recién registrado: sin configuración inicial y con un negocio vacío. */
async function startOnboarding(page: Page) {
  const db = await enterApp(page, { user: { ...ROSA, fullName: 'Carlos Pérez', onboarded: false }, empty: true })
  await page.goto('/')
  await expect(page).toHaveURL(/\/bienvenida$/)
  await expect(page.getByRole('heading', { name: '¡Bienvenido a Cotiza!' })).toBeVisible()
  return db
}

/** Elige un color (el radio es visualmente oculto; se reintenta si el paso aún se está animando). */
async function pickColor(page: Page, name: string) {
  const radio = page.getByRole('radio', { name })
  await expect(async () => {
    await radio.check({ force: true })
    await expect(radio).toBeChecked({ timeout: 500 })
  }).toPass()
}


async function audit(page: Page) {
  await page.waitForTimeout(600)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, 'la página no debe desbordarse horizontalmente').toBeLessThanOrEqual(1)
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([])
}

test('configuración inicial completa: nombre, negocio y color se guardan', async ({ page }) => {
  const db = await startOnboarding(page)
  await audit(page)
  await tap(page.getByRole('button', { name: 'Comenzar' }))

  // Paso 1
  await expect(page.getByText('Paso 1 de 3')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Primero, conozcámonos' })).toBeFocused()
  await audit(page)
  const name = page.getByLabel('¿Cómo te gustaría que te llamemos?')
  await name.fill('')
  await tap(page.getByRole('button', { name: 'Continuar' }))
  await expect(page.getByText('Escribe cómo quieres que te llamemos.')).toBeVisible()
  await name.fill('Carlos')
  await tap(page.getByRole('button', { name: 'Continuar' }))

  // Paso 2
  await expect(page.getByRole('heading', { name: 'Cuéntanos sobre tu negocio' })).toBeVisible()
  await audit(page)
  await page.getByLabel('Nombre del negocio').fill('Comercial Lima SAC')
  await page.getByLabel('RUC').fill('123')
  await tap(page.getByRole('button', { name: 'Continuar' }))
  await expect(page.getByText('El RUC debe tener exactamente 11 números (escribiste 3 números).')).toBeVisible()
  await page.getByLabel('RUC').fill('')
  await tap(page.getByRole('button', { name: 'Continuar' }))

  // Paso 3
  await expect(page.getByRole('heading', { name: 'Dale tu toque personal' })).toBeVisible()
  await audit(page)
  await expect(page.getByRole('img', { name: /Ejemplo de tu cotización en color morado/ })).toBeVisible()
  await pickColor(page, 'Verde')
  await expect(page.getByText('Elegiste: Verde')).toBeVisible()
  await expect(page.getByRole('img', { name: /en color verde/ })).toContainText('Comercial Lima SAC')
  await tap(page.getByRole('button', { name: '¡Empecemos!' }))

  // Resumen
  await expect(page.getByRole('heading', { name: '¡Todo está listo!' })).toBeVisible()
  await audit(page)
  const summary = page.getByRole('list')
  await expect(summary).toContainText('Carlos')
  await expect(summary).toContainText('Comercial Lima SAC')
  await expect(summary).toContainText('Color verde (sin logotipo)')
  await tap(page.getByRole('button', { name: /Ir al inicio/ }))
  await expect(page.getByRole('heading', { name: 'Hola, Carlos', level: 1 })).toBeVisible()
  expect(db.company.trade_name).toBe('Comercial Lima SAC')
  expect(db.company.brand_color).toBe('green')

  // Al volver a entrar ya no se repite la configuración inicial
  await page.goto('/bienvenida')
  await expect(page).toHaveURL(/\/$/)

  // El color queda guardado en Configuración › Mi negocio
  await page.goto('/configuracion/negocio')
  await expect(page.getByRole('radio', { name: 'Verde' })).toBeChecked()
  await expect(page.getByLabel('Nombre comercial')).toHaveValue('Comercial Lima SAC')
})

test('personalizar es opcional: sin tocar nada queda el morado, sin logotipo', async ({ page }) => {
  await startOnboarding(page)
  await tap(page.getByRole('button', { name: 'Comenzar' }))
  await tap(page.getByRole('button', { name: 'Continuar' }))
  await expect(page.getByRole('heading', { name: 'Cuéntanos sobre tu negocio' })).toBeVisible()
  await page.getByLabel('Nombre del negocio').fill('Bodega Doña Juana')
  await tap(page.getByRole('button', { name: 'Continuar' }))
  await expect(page.getByRole('heading', { name: 'Dale tu toque personal' })).toBeVisible()

  // Ya no hay casilla "Personalizar más tarde": se explica que todo es opcional.
  await expect(page.getByText(/Personalizar más tarde/)).toHaveCount(0)
  await expect(page.getByText(/Ambos son opcionales/)).toBeVisible()
  await tap(page.getByRole('button', { name: '¡Empecemos!' }))

  await expect(page.getByRole('heading', { name: '¡Todo está listo!' })).toBeVisible()
  await expect(page.getByRole('list')).toContainText('Color morado (sin logotipo)')
  await tap(page.getByRole('button', { name: /Ir al inicio/ }))
  await page.goto('/configuracion/negocio')
  await expect(page.getByRole('radio', { name: 'Morado' })).toBeChecked()
})

test('"Atrás" conserva lo escrito', async ({ page }) => {
  await startOnboarding(page)
  await tap(page.getByRole('button', { name: 'Comenzar' }))
  await tap(page.getByRole('button', { name: 'Continuar' }))
  await page.getByLabel('Nombre del negocio').fill('Panadería Don Lucho')
  await tap(page.getByRole('button', { name: 'Continuar' }))
  await expect(page.getByRole('heading', { name: 'Dale tu toque personal' })).toBeVisible()
  await tap(page.getByRole('button', { name: 'Atrás' }))
  await expect(page.getByLabel('Nombre del negocio')).toHaveValue('Panadería Don Lucho')
})
