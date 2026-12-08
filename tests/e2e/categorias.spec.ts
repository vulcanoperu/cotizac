import { expect, test } from '@playwright/test'
import { enterApp, tap } from './helpers'

test('categorías: crear, asignar, filtrar, renombrar y eliminar', async ({ page }) => {
  const db = await enterApp(page)
  // Los datos de prueba traen las categorías "Diseño" e "Impresión" (convertidas del texto anterior).
  await page.goto('/productos')
  await tap(page.getByRole('link', { name: 'Categorías' }))
  await expect(page.getByRole('heading', { name: 'Categorías', level: 1 })).toBeVisible()
  const list = page.getByRole('list', { name: 'Tus categorías' })
  await expect(list.getByText('Diseño', { exact: true })).toBeVisible()

  // Nueva categoría y una subcategoría.
  await page.getByLabel('Nombre de la categoría').fill('Papelería')
  await page.getByRole('button', { name: 'Agregar', exact: true }).first().click()
  await expect(list.getByText('Papelería', { exact: true })).toBeVisible()
  const papeleria = list.getByRole('listitem').filter({ hasText: 'Papelería' }).first()
  await tap(papeleria.getByRole('button', { name: 'Agregar subcategoría' }))
  await page.getByLabel('Nueva subcategoría de “Papelería”').fill('Sobres')
  await tap(papeleria.getByRole('button', { name: 'Agregar', exact: true }))
  await expect(page.getByRole('list', { name: 'Subcategorías de Papelería' }).getByText('Sobres')).toBeVisible()

  // Un nombre repetido se explica sin cerrar el formulario.
  await page.getByLabel('Nombre de la categoría').fill('papeleria')
  await page.getByRole('button', { name: 'Agregar', exact: true }).first().click()
  await expect(page.getByText(/Ese nombre ya existe/)).toBeVisible()

  // Asignar la subcategoría a un producto.
  await page.goto('/productos')
  await tap(page.getByRole('link', { name: /Banner de lona/ }))
  await page.getByLabel(/^Categoría/).selectOption({ label: 'Papelería › Sobres' })
  await tap(page.getByRole('button', { name: 'Guardar cambios' }))
  await expect(page.getByRole('heading', { name: 'Mis productos' })).toBeVisible()
  expect(db.products.find((p) => p.name === 'Banner de lona 2×1 m')).toMatchObject({ category: 'Papelería › Sobres' })

  // Filtrar por la categoría incluye sus subcategorías.
  await page.getByLabel('Filtrar por categoría').selectOption({ label: 'Papelería' })
  const catalog = page.getByRole('list', { name: 'Catálogo de productos y servicios' })
  await expect(catalog.getByRole('listitem')).toHaveCount(1)
  await expect(catalog).toContainText('Banner de lona')
  await page.getByLabel('Filtrar por categoría').selectOption({ label: 'Diseño' })
  await expect(catalog.getByRole('listitem')).toHaveCount(2)

  // Renombrar actualiza la ruta del producto.
  await page.goto('/productos/categorias')
  await tap(page.getByRole('button', { name: 'Cambiar nombre de Papelería › Sobres' }))
  const rename = page.getByLabel('Nuevo nombre de la subcategoría “Sobres”')
  await rename.fill('Sobres manila')
  await tap(page.getByRole('button', { name: 'Guardar', exact: true }))
  await expect(page.getByRole('list', { name: 'Subcategorías de Papelería' }).getByText('Sobres manila')).toBeVisible()
  expect(db.products.find((p) => p.name === 'Banner de lona 2×1 m')).toMatchObject({ category: 'Papelería › Sobres manila' })

  // Eliminar pide confirmar en la misma página; el producto queda sin categoría.
  await tap(page.getByRole('button', { name: 'Eliminar Papelería', exact: true }))
  const confirm = page.getByRole('group', { name: 'Confirmar eliminación de Papelería' })
  await expect(confirm).toContainText('También se eliminarán sus subcategoría')
  await tap(confirm.getByRole('button', { name: 'Sí, eliminar' }))
  await expect(list.getByText('Papelería', { exact: true })).toHaveCount(0)
  expect(db.categories.some((c) => c.name === 'Sobres manila')).toBe(false)
  expect(db.products.find((p) => p.name === 'Banner de lona 2×1 m')).toMatchObject({ category_id: null, category: '' })
})

test('categorías: sin categorías se invita a crearlas', async ({ page }) => {
  const db = await enterApp(page, { empty: true })
  db.categories = []
  await page.goto('/productos/categorias')
  await expect(page.getByText('Aún no tienes categorías')).toBeVisible()
  await page.goto('/productos/nuevo')
  await expect(page.getByRole('link', { name: 'Crear categorías' })).toBeVisible()
})
