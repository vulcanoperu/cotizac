import { expect, test, type Page } from '@playwright/test'
import { enterApp, tap } from './helpers'

/** Guarda un borrador para Carlos con "Hora de diseño gráfico" (así ambos quedan "en uso"). */
async function saveDraftWithCarlos(page: Page) {
  await page.goto('/cotizaciones/nueva/cliente')
  await tap(page.getByRole('button', { name: /Carlos Mendoza Rojas/ }))
  await page.getByRole('button', { name: 'Continuar' }).click()
  await tap(page.getByRole('button', { name: 'Agregar Hora de diseño gráfico' }))
  await page.getByRole('button', { name: /^Revisar/ }).filter({ visible: true }).first().click()
  await tap(page.getByRole('button', { name: 'Guardar borrador' }))
  await expect(page.getByText('Borrador guardado')).toBeVisible()
}

test('un cliente sin cotizaciones se elimina, con confirmación en la misma página', async ({ page }) => {
  const db = await enterApp(page)
  const lucia = db.clients.find((c) => c.name === 'Lucía Flores Paredes')!
  await page.goto(`/clientes/${lucia.id}`)
  await expect(page.getByRole('heading', { name: 'Lucía Flores Paredes' })).toBeVisible()

  // Primero pide confirmar; "Cancelar" no borra nada.
  await tap(page.getByRole('button', { name: 'Eliminar' }))
  const confirm = page.getByRole('group', { name: /Confirmar eliminación de a Lucía Flores Paredes/ })
  await expect(confirm).toContainText('¿Eliminar a Lucía Flores Paredes?')
  await expect(confirm).toContainText('No se puede deshacer.')
  await tap(confirm.getByRole('button', { name: 'Cancelar' }))
  await expect(confirm).toHaveCount(0)
  expect(db.clients.some((c) => c.id === lucia.id)).toBe(true)

  await tap(page.getByRole('button', { name: 'Eliminar' }))
  await tap(page.getByRole('button', { name: 'Sí, eliminar' }))
  await expect(page).toHaveURL(/\/clientes$/)
  await expect(page.getByText('Cliente eliminado')).toBeVisible()
  expect(db.clients.some((c) => c.id === lucia.id)).toBe(false)
  await expect(page.getByRole('link', { name: /Lucía Flores Paredes/ })).toHaveCount(0)
})

test('un producto que no está en ninguna cotización se elimina', async ({ page }) => {
  const db = await enterApp(page)
  const banner = db.products.find((p) => p.name === 'Banner de lona 2×1 m')!
  await page.goto(`/productos/${banner.id}/editar`)
  await expect(page.getByRole('heading', { name: 'Editar producto' })).toBeVisible()
  await tap(page.getByRole('button', { name: 'Eliminar' }))
  await expect(page.getByRole('group', { name: /Confirmar eliminación/ })).toContainText('Nunca lo usaste en una cotización')
  await tap(page.getByRole('button', { name: 'Sí, eliminar' }))
  await expect(page).toHaveURL(/\/productos$/)
  await expect(page.getByText('Producto eliminado')).toBeVisible()
  expect(db.products.some((p) => p.id === banner.id)).toBe(false)
})

test('si ya están en una cotización (aunque sea borrador) no se eliminan: se explica y se ofrece archivar', async ({ page }) => {
  const db = await enterApp(page)
  await saveDraftWithCarlos(page)

  const carlos = db.clients.find((c) => c.name === 'Carlos Mendoza Rojas')!
  await page.goto(`/clientes/${carlos.id}`)
  await expect(page.getByText('Ya tiene cotizaciones, por eso no se puede eliminar.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Eliminar' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Archivar' })).toBeVisible()

  const hora = db.products.find((p) => p.name === 'Hora de diseño gráfico')!
  await page.goto(`/productos/${hora.id}/editar`)
  await expect(page.getByText('No se puede eliminar porque ya está en tus cotizaciones.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Eliminar' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Archivar' })).toBeVisible()
})

test('eliminar al cliente de la cotización a medio hacer lo quita de ella', async ({ page }) => {
  const db = await enterApp(page)
  await page.goto('/cotizaciones/nueva/cliente')
  await tap(page.getByRole('button', { name: /Lucía Flores Paredes/ }))
  await expect(page.getByRole('button', { name: /Lucía Flores Paredes/, pressed: true })).toBeVisible()

  const lucia = db.clients.find((c) => c.name === 'Lucía Flores Paredes')!
  await page.goto(`/clientes/${lucia.id}`)
  await tap(page.getByRole('button', { name: 'Eliminar' }))
  await tap(page.getByRole('button', { name: 'Sí, eliminar' }))
  await expect(page).toHaveURL(/\/clientes$/)

  await page.goto('/cotizaciones/nueva/cliente')
  await expect(page.getByRole('heading', { name: '¿Para quién vamos a cotizar?' })).toBeVisible()
  await expect(page.getByRole('button', { pressed: true })).toHaveCount(0)
})
