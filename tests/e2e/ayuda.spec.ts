import { expect, test } from '@playwright/test'
import { enterApp, tap } from './helpers'

test('pie de página con enlaces; no aparece en el asistente de cotización', async ({ page }) => {
  await enterApp(page)
  await page.goto('/')
  const footer = page.getByRole('contentinfo')
  await expect(footer).toContainText(`© ${new Date().getFullYear()} Cotiza`)
  await tap(footer.getByRole('link', { name: 'Ayuda' }))
  await expect(page).toHaveURL(/\/ayuda$/)
  await expect(page.getByRole('heading', { name: 'Ayuda', level: 1 })).toBeVisible()

  await page.goto('/cotizaciones/nueva/cliente')
  await expect(page.getByRole('heading', { name: '¿Para quién vamos a cotizar?' })).toBeVisible()
  await expect(page.getByRole('contentinfo')).toHaveCount(0)
})

test('ayuda: preguntas por tema, abrir una respuesta y buscar', async ({ page }) => {
  await enterApp(page)
  await page.goto('/ayuda')
  for (const t of ['Primeros pasos', 'Cotizaciones', 'Mi negocio y mi cuenta', 'Mi plan']) {
    await expect(page.getByRole('heading', { name: t, level: 2 })).toBeVisible()
  }
  const question = page.getByRole('button', { name: '¿Por qué no puedo eliminar algunas cotizaciones?' })
  await expect(question).toHaveAttribute('aria-expanded', 'false')
  await tap(question)
  await expect(question).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText(/Las que tu cliente ya recibió se archivan/)).toBeVisible()

  // Buscar sin tildes: las encontradas se muestran abiertas
  await page.getByRole('searchbox', { name: 'Buscar en la ayuda' }).fill('numeracion inicial')
  await expect(page.getByRole('button', { name: '¿Puedo empezar la numeración en otro número?' })).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('heading', { name: 'Mi plan', level: 2 })).toHaveCount(0)
  await tap(page.getByRole('link', { name: 'Ir a Mis cotizaciones' }))
  await expect(page).toHaveURL(/\/configuracion\/cotizaciones$/)

  await page.goto('/ayuda')
  await page.getByRole('searchbox', { name: 'Buscar en la ayuda' }).fill('xyzzy')
  await expect(page.getByText('No encontramos esa pregunta')).toBeVisible()
})

test('ayuda desde el menú de perfil y desde Configuración', async ({ page }) => {
  await enterApp(page)
  await page.goto('/configuracion')
  await tap(page.getByRole('link', { name: /Ayuda Preguntas frecuentes/ }))
  await expect(page).toHaveURL(/\/ayuda$/)
  await page.goto('/')
  await page.getByRole('button', { name: /Mi perfil/ }).click()
  await page.getByRole('link', { name: 'Ayuda' }).first().click()
  await expect(page).toHaveURL(/\/ayuda$/)
})
