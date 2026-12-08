import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { issue, type DraftInput, type FakeDb } from './fakeSupabase'
import { enterApp, tap } from './helpers'

/** Emite una cotización para Lucía: `quantity` × Diseño de logotipo (S/ 350 + IGV). */
function seedIssued(db: FakeDb, quantity = '1'): string {
  const client = db.clients.find((c) => c.name === 'Lucía Flores Paredes')!
  const product = db.products.find((p) => p.name === 'Diseño de logotipo')!
  const draft: DraftInput = {
    quotationId: null,
    clientId: client.id as string,
    currency: 'PEN',
    taxMode: 'excluded',
    taxRate: '18',
    lines: [{ productId: product.id as string, name: 'Diseño de logotipo', description: '', unit: 'servicio', quantity, unitPrice: '350', discountType: 'percent', discountValue: '' }],
    globalDiscountType: 'percent',
    globalDiscountValue: '',
    issueDate: '2026-12-06',
    validUntil: '2026-12-21',
    terms: '',
    paymentMethod: '',
    notes: '',
  }
  return issue(db, draft)
}

test('editar una cotización emitida conserva su número y la deja en "Emitida"', async ({ page }) => {
  const db = await enterApp(page)
  seedIssued(db)
  const second = seedIssued(db)
  db.quotations.find((q) => q.id === second)!.status = 'sent'

  await page.goto(`/cotizaciones/${second}`)
  await expect(page.getByRole('heading', { name: 'Cotización COT-0002' })).toBeVisible()
  await tap(page.getByRole('button', { name: 'Editar cotización' }))

  // Mismo editor que una nueva, con el número a la vista.
  await expect(page.getByRole('heading', { name: 'Editar cotización COT-0002' })).toBeVisible()
  await tap(page.getByRole('button', { name: 'Sumar uno a Diseño de logotipo' }))
  await page.getByRole('button', { name: /^Revisar/ }).filter({ visible: true }).first().click()
  await expect(page.getByText('Conserva el número COT-0002')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Emitir cotización' })).toHaveCount(0)
  await tap(page.getByRole('button', { name: 'Guardar cambios' }))

  // Vuelve al detalle: mismo número, importes nuevos, estado "Emitida" y "Editada" en el historial.
  await expect(page.getByText('Cotización COT-0002 actualizada')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Cotización COT-0002' })).toBeVisible()
  await expect(page.getByRole('article', { name: 'Vista previa del documento' })).toContainText('S/ 826.00')
  await expect(page.getByRole('heading', { name: 'Historial' }).locator('..')).toContainText('Editada')
  const q = db.quotations.find((x) => x.id === second)!
  expect(q).toMatchObject({ number: 'COT-0002', status: 'issued', total: '826.00' })
  expect(db.quotations).toHaveLength(2)
})

test('cancelar la edición no cambia la cotización', async ({ page }) => {
  const db = await enterApp(page)
  const id = seedIssued(db)
  await page.goto(`/cotizaciones/${id}`)
  await tap(page.getByRole('button', { name: 'Editar cotización' }))
  await tap(page.getByRole('button', { name: 'Sumar uno a Diseño de logotipo' }))
  await page.getByRole('button', { name: /^Revisar/ }).filter({ visible: true }).first().click()
  await tap(page.getByRole('button', { name: 'Cancelar edición' }))
  await expect(page.getByRole('heading', { name: 'Cotización COT-0001' })).toBeVisible()
  expect(db.quotations[0]).toMatchObject({ total: '413.00', status: 'issued' })
})

test('eliminar ajusta la numeración: la última libera su número, una anterior deja el hueco', async ({ page }) => {
  const db = await enterApp(page)
  seedIssued(db)
  const second = seedIssued(db)
  const third = seedIssued(db)

  // Una anterior: su número queda sin usar.
  await page.goto(`/cotizaciones/${second}`)
  await tap(page.getByRole('button', { name: 'Eliminar cotización' }))
  const confirm2 = page.getByRole('group', { name: 'Confirmar eliminación de la cotización COT-0002' })
  await expect(confirm2).toContainText('El número COT-0002 quedará sin usar')
  await tap(confirm2.getByRole('button', { name: 'Sí, eliminar' }))
  await expect(page.getByRole('heading', { name: 'Mis cotizaciones' })).toBeVisible()
  await expect(page.getByText('Tu próxima cotización será la COT-0004.')).toBeVisible()

  // La última: su número se libera, y con él el hueco de abajo.
  await page.goto(`/cotizaciones/${third}`)
  await tap(page.getByRole('button', { name: 'Eliminar cotización' }))
  const confirm3 = page.getByRole('group', { name: 'Confirmar eliminación de la cotización COT-0003' })
  await expect(confirm3).toContainText('tu próxima cotización usará el número COT-0003')
  // Cancelar no borra nada.
  await tap(confirm3.getByRole('button', { name: 'Cancelar' }))
  expect(db.quotations).toHaveLength(2)
  await tap(page.getByRole('button', { name: 'Eliminar cotización' }))
  await tap(page.getByRole('group', { name: /Confirmar eliminación/ }).getByRole('button', { name: 'Sí, eliminar' }))
  await expect(page.getByText('Tu próxima cotización será la COT-0002.')).toBeVisible()
  expect(db.quotations.map((q) => q.number)).toEqual(['COT-0001'])
  await expect(page.getByRole('list', { name: 'Lista de cotizaciones' }).getByRole('listitem')).toHaveCount(1)

  // La siguiente que se emita toma el número libre.
  seedIssued(db)
  expect(db.quotations.map((q) => q.number)).toEqual(['COT-0001', 'COT-0002'])
})

test('los planes se muestran uno al lado del otro', async ({ page }) => {
  await enterApp(page)
  await page.goto('/mi-plan')
  const cards = page.getByRole('list', { name: 'Planes disponibles' }).getByRole('listitem').filter({ hasText: '/mes' })
  await expect(cards).toHaveCount(3)
  const boxes = await Promise.all([0, 1, 2].map((i) => cards.nth(i).boundingBox()))
  // Misma fila: la misma altura de inicio y cada uno a la derecha del anterior.
  expect(Math.abs(boxes[0]!.y - boxes[1]!.y)).toBeLessThan(2)
  expect(Math.abs(boxes[1]!.y - boxes[2]!.y)).toBeLessThan(2)
  expect(boxes[1]!.x).toBeGreaterThan(boxes[0]!.x)
  expect(boxes[2]!.x).toBeGreaterThan(boxes[1]!.x)
  // La página no se desborda de lado (la fila se desliza dentro de su propio espacio).
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
})

test('a11y: detalle con la confirmación de eliminación abierta', async ({ page }) => {
  const db = await enterApp(page)
  const id = seedIssued(db)
  await page.goto(`/cotizaciones/${id}`)
  await tap(page.getByRole('button', { name: 'Eliminar cotización' }))
  await expect(page.getByRole('group', { name: /Confirmar eliminación/ })).toContainText('tu próxima cotización usará')
  await page.waitForTimeout(500)
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([])
})

/** Marca la cotización como enviada (como al usar "Cambiar estado"). */
function markSent(db: FakeDb, id: string) {
  const q = db.quotations.find((x) => x.id === id)!
  q.status = 'sent'
  ;(q.quotation_status_history as { status: string; changed_at: string }[]).push({ status: 'sent', changed_at: new Date().toISOString() })
}

test('una cotización enviada no se elimina: se archiva, aparece en "Archivadas" y se restaura', async ({ page }) => {
  const db = await enterApp(page)
  const id = seedIssued(db)
  markSent(db, id)

  await page.goto(`/cotizaciones/${id}`)
  await expect(page.getByRole('heading', { name: 'Cotización COT-0001' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Eliminar cotización' })).toHaveCount(0)
  await expect(page.getByText('Ya se la enviaste a tu cliente, por eso no se elimina.')).toBeVisible()
  await tap(page.getByRole('button', { name: 'Archivar cotización' }))

  // Archivada: conserva el número; no se edita ni cambia de estado hasta restaurarla.
  await expect(page.getByText('Cotización COT-0001 archivada')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Restaurar cotización' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Editar cotización' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Duplicar cotización' })).toBeVisible()
  expect(db.quotations[0]).toMatchObject({ number: 'COT-0001', status: 'sent' })
  expect(db.quotations[0]!.archived_at).toBeTruthy()

  // Sale de la lista; como no quedan otras, la página lo explica y lleva a "Archivadas".
  await page.goto('/cotizaciones')
  await expect(page.getByRole('heading', { name: 'No tienes cotizaciones en tu lista' })).toBeVisible()
  await tap(page.getByRole('button', { name: 'Ver archivadas' }))
  await expect(page).toHaveURL(/ver=archivadas/)
  const list = page.getByRole('list', { name: 'Lista de cotizaciones' })
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(list).toContainText('COT-0001')

  // Restaurar la devuelve a la lista.
  await list.getByRole('link').first().click()
  await tap(page.getByRole('button', { name: 'Restaurar cotización' }))
  await expect(page.getByText('Cotización COT-0001 restaurada')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Archivar cotización' })).toBeVisible()
  expect(db.quotations[0]!.archived_at).toBeNull()
  await page.goto('/cotizaciones')
  await expect(page.getByRole('list', { name: 'Lista de cotizaciones' }).getByRole('listitem')).toHaveCount(1)
})

test('la lista separa activas y archivadas', async ({ page }) => {
  const db = await enterApp(page)
  seedIssued(db)
  const sent = seedIssued(db)
  markSent(db, sent)
  db.quotations.find((q) => q.id === sent)!.archived_at = new Date().toISOString()

  await page.goto('/cotizaciones')
  const list = page.getByRole('list', { name: 'Lista de cotizaciones' })
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(list).toContainText('COT-0001')
  await tap(page.getByRole('radio', { name: 'Archivadas' }))
  await expect(page.getByText('1 cotización archivada')).toBeVisible()
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(list).toContainText('COT-0002')
  // Los borradores nunca se archivan: no aparecen como filtro.
  await expect(page.getByRole('combobox', { name: 'Estado' }).locator('option', { hasText: 'Borrador' })).toHaveCount(0)
})

test('a11y: cotización archivada y sección "Archivadas"', async ({ page }) => {
  const db = await enterApp(page)
  const id = seedIssued(db)
  markSent(db, id)
  db.quotations[0]!.archived_at = new Date().toISOString()
  for (const url of [`/cotizaciones/${id}`, '/cotizaciones?ver=archivadas']) {
    await page.goto(url)
    await expect(page.getByText('COT-0001').first()).toBeVisible()
    await page.waitForTimeout(500)
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(r.violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([])
  }
})

test('número inicial: se elige en Configuración y no permite repetir números', async ({ page }) => {
  const db = await enterApp(page)
  await page.goto('/configuracion/cotizaciones')
  const field = page.getByRole('textbox', { name: 'Número inicial' })
  await expect(field).toHaveValue('1')
  await expect(page.getByText('Tu primera cotización será la COT-0001.')).toBeVisible()

  await field.fill('120')
  await expect(page.getByText('Tu primera cotización será la COT-0120.')).toBeVisible()
  await tap(page.getByRole('button', { name: 'Guardar' }))
  await expect(page.getByText('¡Todo listo!')).toBeVisible()
  expect(db.nextNumber).toBe(120)

  // La primera emitida usa ese número; después no se puede volver a uno ya usado.
  seedIssued(db)
  expect(db.quotations[0]!.number).toBe('COT-0120')
  await page.reload()
  await expect(field).toHaveValue('121')
  await expect(page.getByText('Ya emitiste hasta la COT-0120: usa 121 o un número mayor.')).toBeVisible()
  await field.fill('50')
  await tap(page.getByRole('button', { name: 'Guardar' }))
  await expect(page.getByText('Ya emitiste hasta la COT-0120. Usa 121 o un número mayor.')).toBeVisible()
  expect(db.nextNumber).toBe(121)
})
