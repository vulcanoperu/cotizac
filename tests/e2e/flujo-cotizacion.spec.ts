import { expect, test, type Page } from '@playwright/test'
import { REGISTRY } from './fakeSupabase'
import { enterApp, tap } from './helpers'

/** Avanza al siguiente paso del asistente (cliente o producto). */
const next = (page: Page) => page.getByRole('button', { name: 'Continuar' }).click()

test('inicio: saludo, accesos para agregar con contadores y actividad comercial', async ({ page }) => {
  const db = await enterApp(page)
  // Con al menos una cotización (aquí, un borrador) ya no se muestran los primeros pasos.
  db.quotations.push({ id: 'borrador', status: 'draft', number: null, issued_at: null, archived_at: null })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Hola, Rosa', level: 1 })).toBeVisible()
  await expect(page.getByText('¿Qué quieres hacer hoy?')).toBeVisible()
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    // El encabezado muestra el nombre de pila completo
    await expect(page.getByRole('button', { name: /Mi perfil/ })).toContainText('Rosa')
  }
  const add = page.getByRole('navigation', { name: 'Agregar' })
  await expect(page.getByText('O puedes agregar:')).toBeVisible()
  // Contadores: 3 clientes y 3 productos en los datos de prueba
  await expect(add.getByRole('link', { name: /Agregar Cliente 3 registrados/ })).toBeVisible()
  await expect(add.getByRole('link', { name: /Agregar Producto 3 registrados/ })).toBeVisible()

  // Actividad comercial del mes: todavía sin cotizaciones
  const activity = page.getByRole('region', { name: 'Mi actividad comercial' })
  await expect(activity.getByRole('combobox', { name: 'Período' })).toHaveValue('this-month')
  await expect(activity).toContainText('Total cotizadoS/ 0Total')
  await expect(activity).toContainText('Total aceptadoS/ 0Por')
  await expect(activity).toContainText('Por responder0')

  await tap(add.getByRole('link', { name: /Cliente/ }))
  await expect(page).toHaveURL(/\/clientes\/nuevo$/)
  await page.goto('/')
  await tap(add.getByRole('link', { name: /Producto/ }))
  await expect(page).toHaveURL(/\/productos\/nuevo$/)
  // Ya no existe el modo rápido: todo se crea con el asistente paso a paso.
  await page.goto('/')
  await expect(page.getByText(/modo rápido/i)).toHaveCount(0)
})

test('asistente guiado: crear, emitir y ver cotización con importes correctos', async ({ page }) => {
  const db = await enterApp(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Crear cotización' }).click()

  // Paso 1: cliente
  await expect(page.getByRole('heading', { name: '¿Para quién vamos a cotizar?' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar cliente' }).fill('Lucía')
  await tap(page.getByRole('button', { name: /Lucía Flores Paredes/ }))
  await page.getByRole('button', { name: 'Continuar' }).click()

  // Paso 2: productos — 2 × Diseño de logotipo (350) = 700 + IGV 126 = 826
  await expect(page.getByRole('heading', { name: '¿Qué deseas cotizar?' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar producto o servicio' }).fill('logotipo')
  await tap(page.getByRole('button', { name: 'Agregar Diseño de logotipo' }))
  await tap(page.getByRole('button', { name: 'Sumar uno a Diseño de logotipo' }))
  // Reflow: con ítems agregados la página no debe desbordarse en móvil
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
  const revisar = page.getByRole('button', { name: /^Revisar/ }).filter({ visible: true }).first()
  await revisar.click()

  // Paso 3: revisión
  await expect(page.getByRole('heading', { name: 'Revisemos tu cotización' })).toBeVisible()
  const doc = page.getByRole('article', { name: 'Vista previa del documento' })
  await expect(doc).toContainText('Lucía Flores Paredes')
  await expect(doc).toContainText('S/ 826.00')
  await page.getByRole('button', { name: 'Emitir cotización' }).click()

  // Confirmación
  await expect(page.getByRole('heading', { name: '¡Tu cotización está lista!' })).toBeVisible()
  await expect(page.getByText('COT-0001', { exact: true })).toBeVisible()
  expect(db.quotations[0]).toMatchObject({ status: 'issued', total: '826.00', number: 'COT-0001' })
  await page.getByRole('button', { name: 'Sí, marcar como enviada' }).click()
  await expect(page.getByText('Marcada como enviada')).toBeVisible()
  expect(db.quotations[0]!.status).toBe('sent')

  // Descarga del PDF (generado en el navegador)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar PDF' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('Cotizacion-COT-0001-Lucia-Flores-Paredes.pdf')

  // El inicio ya la cuenta en la actividad del mes (emitida y sin respuesta)
  await page.goto('/')
  const activity = page.getByRole('region', { name: 'Mi actividad comercial' })
  await expect(activity).toContainText('Total cotizadoS/ 826Total')
  await expect(activity).toContainText('Por responder1')
  // Otro período: nada
  await activity.getByRole('combobox', { name: 'Período' }).selectOption('last-year')
  await expect(activity).toContainText('Total cotizadoS/ 0Total')
})

test('el antiguo enlace del modo rápido abre el asistente; borrador sin IGV', async ({ page }) => {
  const db = await enterApp(page)
  await page.goto('/cotizaciones/rapida')
  await expect(page).toHaveURL(/\/cotizaciones\/nueva\/cliente$/)
  await tap(page.getByRole('button', { name: /Carlos Mendoza Rojas/ }))
  await page.getByRole('button', { name: 'Continuar' }).click()
  await tap(page.getByRole('button', { name: 'Agregar Hora de diseño gráfico' }))
  await tap(page.getByRole('radio', { name: 'Sin IGV' }))
  await page.getByRole('button', { name: /^Revisar/ }).filter({ visible: true }).first().click()
  // 1 × 60 sin IGV = 60
  await expect(page.getByRole('article', { name: 'Vista previa del documento' })).toContainText('S/ 60.00')
  await tap(page.getByRole('button', { name: 'Guardar borrador' }))
  await expect(page.getByText('Borrador guardado')).toBeVisible()
  expect(db.quotations[0]).toMatchObject({ status: 'draft', number: null, total: '60.00' })
})

test('registrar cliente desde el asistente y volver con él seleccionado', async ({ page }) => {
  const db = await enterApp(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Crear cotización' }).click()
  await page.getByRole('link', { name: 'Cliente nuevo' }).click()
  // La pantalla se carga aparte: esperar a que llegue antes de tocar "Continuar" (el asistente también tiene uno).
  await expect(page.getByRole('heading', { name: 'Agregar cliente' })).toBeVisible()
  // Asistente de 3 pasos: documento (opcional) → nombre → más datos.
  await next(page)
  await page.getByLabel('Nombre completo').fill('Pedro Sánchez Ríos')
  await next(page)
  await page.getByRole('button', { name: 'Guardar y volver' }).click()
  await expect(page.getByRole('heading', { name: '¿Qué deseas cotizar?' })).toBeVisible()
  expect(db.clients.some((c) => c.name === 'Pedro Sánchez Ríos' && c.company_id === db.companyId)).toBe(true)
})

test('desde la cotización se edita el cliente elegido (sin DNI) y se vuelve con los cambios', async ({ page }) => {
  const db = await enterApp(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Crear cotización' }).click()
  await page.getByRole('link', { name: 'Cliente nuevo' }).click()
  await expect(page.getByRole('heading', { name: 'Agregar cliente' })).toBeVisible()
  await tap(page.getByRole('button', { name: /No tengo su DNI/ }))
  await page.getByLabel('Nombre completo').fill('Jorge Quispe')
  await next(page)
  await page.getByRole('button', { name: 'Guardar y volver' }).click()
  await expect(page.getByRole('heading', { name: '¿Qué deseas cotizar?' })).toBeVisible()
  await tap(page.getByRole('button', { name: 'Volver al paso 1: Cliente' }))
  await expect(page.getByRole('heading', { name: '¿Para quién vamos a cotizar?' })).toBeVisible()

  // Elegido: se puede corregir su nombre sin salir de la cotización.
  await tap(page.getByRole('link', { name: 'Editar datos o agregar DNI' }))
  await expect(page.getByRole('heading', { name: 'Editar cliente' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Volver a la cotización/ })).toBeVisible()
  await page.getByLabel('Nombre completo').fill('Jorge Quispe Ramos')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  // Vuelve a la cotización con el cliente aún elegido y el nombre nuevo.
  await expect(page.getByRole('heading', { name: '¿Qué deseas cotizar?' })).toBeVisible()
  await tap(page.getByRole('button', { name: 'Volver al paso 1: Cliente' }))
  await expect(page.getByRole('button', { name: /Jorge Quispe Ramos/, pressed: true })).toBeVisible()
  expect(db.clients.find((c) => c.name === 'Jorge Quispe Ramos')).toMatchObject({ document_number: '' })
})

test('buscar un RUC que no está entre mis clientes lo trae de SUNAT y se registra en un paso', async ({ page }) => {
  const db = await enterApp(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Crear cotización' }).click()
  await expect(page.getByRole('heading', { name: '¿Para quién vamos a cotizar?' })).toBeVisible()
  const search = page.getByRole('searchbox', { name: 'Buscar cliente' })

  // Un documento de un cliente ya registrado se encuentra en la lista, sin consultar SUNAT/RENIEC.
  await search.fill('41234567')
  await expect(page.getByRole('button', { name: /Carlos Mendoza Rojas/ })).toBeVisible()

  // Un DNI que no existe en ningún lado: se puede registrar igual.
  await search.fill('11112222')
  await expect(page.getByText('Tampoco aparece en RENIEC.', { exact: false })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Registrar con este DNI' })).toBeVisible()

  // Un RUC nuevo: se muestra la razón social de SUNAT.
  await search.fill(REGISTRY.ruc.numero)
  await expect(page.getByText('No está entre tus clientes, pero lo encontramos en SUNAT:')).toBeVisible()
  await expect(page.getByText('CONSTRUCTORA LOS ANDES S.A.C.')).toBeVisible()
  await tap(page.getByRole('link', { name: 'Registrarlo como cliente' }))

  // El formulario llega con el RUC, el tipo y la razón social ya cargados (sin otra consulta).
  await expect(page.getByRole('heading', { name: 'Agregar cliente' })).toBeVisible()
  await expect(page.getByLabel(/^RUC/)).toHaveValue(REGISTRY.ruc.numero)
  await expect(page.getByRole('radio', { name: 'Empresa' })).toBeChecked()
  await expect(page.getByText('CONSTRUCTORA LOS ANDES S.A.C.')).toBeVisible()
  await next(page)
  await expect(page.getByLabel(/Razón social/)).toHaveValue('CONSTRUCTORA LOS ANDES S.A.C.')
  await next(page)
  await page.getByRole('button', { name: 'Guardar y volver' }).click()
  await expect(page.getByRole('heading', { name: '¿Qué deseas cotizar?' })).toBeVisible()
  expect(db.clients.find((c) => c.document_number === REGISTRY.ruc.numero)).toMatchObject({ kind: 'company', name: 'CONSTRUCTORA LOS ANDES S.A.C.' })
  expect(db.functionCalls.filter((c) => c === REGISTRY.ruc.numero)).toHaveLength(1)
})

test('mensajes de validación en lenguaje natural', async ({ page }) => {
  await enterApp(page)
  await page.goto('/clientes/nuevo')
  await page.getByRole('radio', { name: 'Empresa' }).click()
  await page.getByLabel(/^RUC/).fill('12345678901')
  // No avanza al siguiente paso con un RUC inválido.
  await next(page)
  await expect(page.getByText('Revisa el RUC: estos 11 números no forman un RUC válido.')).toBeVisible()
  await expect(page.getByRole('heading', { name: '¿A quién vas a registrar?' })).toBeVisible()
  await page.getByLabel(/^RUC/).fill('')
  await next(page)
  // El nombre es obligatorio.
  await next(page)
  await expect(page.getByText('Escribe el nombre del cliente.')).toBeVisible()
})

test('DNI exactamente 8 números y RUC exactamente 11, con aviso claro', async ({ page }) => {
  await enterApp(page)
  await page.goto('/clientes/nuevo')
  // Persona = DNI; Empresa = RUC. Ya no se elige el documento aparte.
  await expect(page.getByRole('radio', { name: /números/ })).toHaveCount(0)
  await expect(page.getByLabel(/^DNI/)).toHaveAttribute('placeholder', '8 números')
  const dni = page.getByLabel(/^DNI/)
  await expect(dni).toHaveAttribute('maxlength', '8')
  // Solo números: letras y espacios se descartan; no pasa de 8.
  await dni.pressSequentially('45a8 71')
  await expect(dni).toHaveValue('45871')
  await expect(page.getByText('5 de 8 números')).toBeVisible()
  await dni.fill('123456789')
  await expect(dni).toHaveValue('12345678')
  // Incompleto: al salir del campo se avisa enseguida, y no deja continuar.
  await dni.fill('4587123')
  await page.getByRole('heading', { name: '¿A quién vas a registrar?' }).click()
  await expect(page.getByText('El DNI debe tener exactamente 8 números (escribiste 7 números).')).toBeVisible()
  await next(page)
  await expect(page.getByRole('heading', { name: '¿A quién vas a registrar?' })).toBeVisible()

  // RUC (empresa): 11 números.
  await tap(page.getByRole('radio', { name: 'Empresa' }))
  const ruc = page.getByLabel(/^RUC/)
  await expect(ruc).toHaveValue('')
  await expect(ruc).toHaveAttribute('maxlength', '11')
  await ruc.fill('2010007097')
  await expect(page.getByText('10 de 11 números')).toBeVisible()
  await next(page)
  await expect(page.getByText('El RUC debe tener exactamente 11 números (escribiste 10 números).')).toBeVisible()
  await ruc.fill('20100070971')
  await next(page)
  await expect(page.getByText('Revisa el RUC: estos 11 números no forman un RUC válido.')).toBeVisible()
  await ruc.fill('20100070970')
  await next(page)
  await expect(page.getByRole('heading', { name: 'Nombre y teléfono' })).toBeVisible()
})

test('cliente persona: el documento va primero y el DNI carga el nombre completo', async ({ page }) => {
  const db = await enterApp(page)
  await page.goto('/clientes/nuevo')
  // El primer campo del formulario (después del tipo) es el documento, y tiene el foco.
  const doc = page.getByLabel(/^DNI/)
  await expect(doc).toBeFocused()
  const fields = page.locator('form input:not([type=radio])')
  await expect(fields.first()).toHaveAccessibleName(/^DNI/)

  await doc.fill(REGISTRY.dni.numero)
  // En el primer paso ya se ve el nombre encontrado.
  await expect(page.getByText('Maria Elena Quispe de la Cruz')).toBeVisible()
  await next(page)
  const name = page.getByLabel('Nombre completo')
  await expect(name).toHaveValue('Maria Elena Quispe de la Cruz')
  // El nombre oficial queda de solo lectura, con un botón para editarlo si hace falta.
  await expect(name).toHaveAttribute('readonly', '')
  await expect(page.getByText('Dato de RENIEC.')).toBeVisible()
  await page.getByRole('button', { name: 'Editar nombre' }).click()
  await expect(name).not.toHaveAttribute('readonly', '')
  await expect(name).toBeFocused()
  // La función se "despierta" al abrir el formulario.
  expect(db.functionCalls[0]).toBe('warmup')
  await next(page)
  await page.getByRole('button', { name: 'Guardar cliente' }).click()
  await expect(page.getByRole('heading', { name: 'Maria Elena Quispe de la Cruz' })).toBeVisible()
  expect(db.clients.find((c) => c.document_number === REGISTRY.dni.numero)).toMatchObject({ kind: 'person', name: 'Maria Elena Quispe de la Cruz' })
})

test('cliente empresa: el RUC carga razón social y dirección de SUNAT', async ({ page }) => {
  const db = await enterApp(page)
  await page.goto('/clientes/nuevo')
  // Una empresa se registra con su RUC.
  await tap(page.getByRole('radio', { name: 'Empresa' }))
  await page.getByLabel(/^RUC/).fill(REGISTRY.ruc.numero)
  await expect(page.getByText('CONSTRUCTORA LOS ANDES S.A.C.')).toBeVisible()
  // Escribir el RUC no lanza antes una búsqueda de DNI con sus 8 primeros dígitos.
  expect(db.functionCalls.filter((c) => c !== 'warmup')).toEqual([REGISTRY.ruc.numero])
  await next(page)
  await expect(page.getByLabel(/Razón social/)).toHaveValue('CONSTRUCTORA LOS ANDES S.A.C.')
  await expect(page.getByLabel(/Razón social/)).toHaveAttribute('readonly', '')
  await expect(page.getByText('Dato de SUNAT.')).toBeVisible()
  // El último paso trae la dirección cargada.
  await next(page)
  await expect(page.getByLabel(/^Dirección/)).toHaveValue('AV. LOS INCAS NRO 120, WANCHAQ, CUSCO, CUSCO')
  await tap(page.getByRole('button', { name: 'Guardar cliente' }))
  await expect(page.getByRole('heading', { name: 'CONSTRUCTORA LOS ANDES S.A.C.' })).toBeVisible()
  expect(db.clients.find((c) => c.document_number === REGISTRY.ruc.numero)).toMatchObject({ kind: 'company', address: 'AV. LOS INCAS NRO 120, WANCHAQ, CUSCO, CUSCO' })
})

test('cambiar entre Persona y Empresa limpia el formulario', async ({ page }) => {
  await enterApp(page)
  await page.goto('/clientes/nuevo')
  await page.getByLabel(/^DNI/).fill(REGISTRY.dni.numero)
  await next(page)
  await expect(page.getByLabel('Nombre completo')).toHaveValue('Maria Elena Quispe de la Cruz')
  await page.getByLabel(/^Celular o teléfono/).fill('987654321')
  // Ya no se muestra la ayuda de WhatsApp bajo el teléfono.
  await expect(page.getByText('Lo usamos para abrir WhatsApp.')).toHaveCount(0)
  await next(page)
  await page.getByLabel(/^Correo electrónico/).fill('maria@correo.pe')

  // Volver al primer paso (desde el indicador de progreso) y cambiar a Empresa.
  await tap(page.getByRole('button', { name: 'Volver al paso 1: Documento' }))
  await tap(page.getByRole('radio', { name: 'Empresa' }))
  await expect(page.getByLabel(/^RUC/)).toHaveValue('')
  await next(page)
  await expect(page.getByLabel(/Razón social/)).toHaveValue('')
  await expect(page.getByLabel(/Razón social/)).not.toHaveAttribute('readonly', '')
  await expect(page.getByLabel(/^Celular o teléfono/)).toHaveValue('')
  await page.getByLabel(/Razón social/).fill('Empresa sin datos')
  await next(page)
  await expect(page.getByLabel(/^Correo electrónico/)).toHaveValue('')

  // Y al volver a Persona, el mismo DNI se vuelve a cargar.
  await tap(page.getByRole('button', { name: 'Volver al paso 1: Documento' }))
  await tap(page.getByRole('radio', { name: 'Persona' }))
  await page.getByLabel(/^DNI/).fill(REGISTRY.dni.numero)
  await next(page)
  await expect(page.getByLabel('Nombre completo')).toHaveValue('Maria Elena Quispe de la Cruz')
})

test('si el documento no existe o la búsqueda no está activada, se escribe a mano', async ({ page }) => {
  const db = await enterApp(page)
  await page.goto('/clientes/nuevo')
  await page.getByLabel(/^DNI/).fill('11112222')
  await expect(page.getByText('No encontramos este número en RENIEC. Revisa los dígitos o escribe los datos a mano.')).toBeVisible()
  await next(page)
  await expect(page.getByLabel('Nombre completo')).toHaveValue('')
  await page.getByRole('button', { name: 'Atrás' }).click()

  db.registry = null
  await page.getByLabel(/^DNI/).fill('33334444')
  await expect(page.getByRole('status').filter({ hasText: 'Búsqueda automática no activada' })).toBeVisible()
  await next(page)
  await page.getByLabel('Nombre completo').fill('Ana Torres')
  await next(page)
  await page.getByRole('button', { name: 'Guardar cliente' }).click()
  await expect(page.getByRole('heading', { name: 'Ana Torres' })).toBeVisible()
})

test('cliente sin DNI ni RUC: se registra solo con el nombre y luego se puede agregar', async ({ page }) => {
  const db = await enterApp(page)
  await page.goto('/clientes/nuevo')
  await tap(page.getByRole('radio', { name: 'Empresa' }))
  await page.getByLabel(/^RUC/).fill('2060')
  // Un camino visible: descarta lo escrito y pasa directo al nombre.
  await tap(page.getByRole('button', { name: /No tengo su RUC/ }))
  await expect(page.getByRole('heading', { name: 'Nombre y teléfono' })).toBeVisible()
  await expect(page.getByText(/Sin RUC: escribe el nombre/)).toBeVisible()
  // "Agregar RUC" vuelve al primer paso, ya vacío.
  await tap(page.getByRole('button', { name: 'Agregar RUC' }))
  await expect(page.getByLabel(/^RUC/)).toHaveValue('')
  await tap(page.getByRole('button', { name: /No tengo su RUC/ }))
  await page.getByLabel(/Razón social/).fill('Ferretería El Tornillo')
  await next(page)
  await tap(page.getByRole('button', { name: 'Guardar cliente' }))
  await expect(page.getByRole('heading', { name: 'Ferretería El Tornillo' })).toBeVisible()
  expect(db.clients.find((c) => c.name === 'Ferretería El Tornillo')).toMatchObject({ kind: 'company', document_number: '' })
  // En su ficha se ofrece completar el documento después.
  await tap(page.getByRole('link', { name: 'Agregar RUC' }))
  await expect(page.getByRole('heading', { name: 'Editar cliente' })).toBeVisible()
  await expect(page.getByLabel(/^RUC/)).toBeVisible()
})

test('agregar producto con el asistente paso a paso', async ({ page }) => {
  const db = await enterApp(page)
  await page.goto('/productos/nuevo')
  await expect(page.getByRole('heading', { name: '¿Qué vas a vender?' })).toBeVisible()
  await next(page)
  await expect(page.getByText('Escribe el nombre del producto o servicio.')).toBeVisible()
  await page.getByLabel('Nombre').fill('Volantes A5')
  await page.getByLabel(/^Categoría/).selectOption({ label: 'Impresión' })
  await next(page)
  await expect(page.getByRole('heading', { name: '¿Cuánto cuesta?' })).toBeVisible()
  await next(page)
  await expect(page.getByText('Escribe el precio, por ejemplo 25.50')).toBeVisible()
  await page.getByRole('textbox', { name: 'Precio' }).fill('0.25')
  await next(page)
  await expect(page.getByRole('heading', { name: 'Detalles (opcionales)' })).toBeVisible()
  await page.getByLabel(/^Código/).fill('VOL-A5')
  await page.getByRole('button', { name: 'Guardar producto' }).click()
  await expect(page.getByRole('heading', { name: 'Mis productos' })).toBeVisible()
  expect(db.products.find((p) => p.name === 'Volantes A5')).toMatchObject({ code: 'VOL-A5', unit_price: '0.25', category: 'Impresión' })
})

test('la búsqueda de clientes ignora tildes y mayúsculas', async ({ page }) => {
  await enterApp(page)
  await page.goto('/clientes')
  await page.getByRole('searchbox').first().fill('LUCIA')
  await expect(page.getByText('Lucía Flores Paredes')).toBeVisible()
  await expect(page.getByText('Carlos Mendoza Rojas')).toHaveCount(0)
})

test('la app funciona sin animaciones ni 3D', async ({ page }) => {
  await enterApp(page)
  await page.evaluate(() =>
    localStorage.setItem('cotiza.prefs.v1', JSON.stringify({ state: { theme: 'light', largeText: true, reduceMotion: true, celebratedFirstQuote: false, effects3d: false }, version: 0 })),
  )
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/reduce-motion/)
  await expect(page.locator('canvas')).toHaveCount(0)
  await tap(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Productos' }).filter({ visible: true }).first())
  await expect(page.getByRole('heading', { name: 'Mis productos' })).toBeVisible()
})
