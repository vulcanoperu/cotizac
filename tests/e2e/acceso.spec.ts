import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { createFakeDb, ROSA, sessionFor, installFakeSupabase, type FakeUser } from './fakeSupabase'
import { enterApp, tap } from './helpers'

/** Abre una pantalla de acceso sin sesión, con el Supabase simulado. */
async function fresh(page: Page, path: string, pendingSignup?: { name: string; email: string }) {
  const db = await installFakeSupabase(page, createFakeDb())
  await page.goto('/login')
  await page.evaluate((pending) => {
    localStorage.clear()
    sessionStorage.clear()
    if (pending) sessionStorage.setItem('cotiza.signup.v1', JSON.stringify({ state: { pendingSignup: pending }, version: 0 }))
  }, pendingSignup)
  await page.goto(path)
  return db
}

/** Dirección a la que lleva un enlace de correo de Supabase (flujo implícito). */
function emailLink(path: string, user: FakeUser, type: 'signup' | 'recovery') {
  const s = sessionFor(user)
  const hash = new URLSearchParams({
    access_token: s.access_token,
    refresh_token: s.refresh_token,
    expires_in: String(s.expires_in),
    expires_at: String(s.expires_at),
    token_type: 'bearer',
    type,
  })
  return `${path}#${hash.toString()}`
}

test('crear cuenta (registro abierto) → verificar correo → el enlace abre la configuración inicial', async ({ page }) => {
  const db = await fresh(page, '/login')
  await page.getByRole('link', { name: 'Crear cuenta' }).click()
  await expect(page.getByRole('heading', { name: 'Crea tu cuenta' })).toBeVisible()

  // Validaciones en lenguaje natural
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByText('Escribe tu nombre completo.')).toBeVisible()
  await page.getByLabel('Nombre completo').fill('Joel Quispe')
  await page.getByLabel('Correo electrónico').fill('nuevo@correo.com')
  await page.getByLabel('Contraseña', { exact: true }).fill('clave1234')
  await page.getByLabel('Confirmar contraseña', { exact: true }).fill('clave9999')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByText('Las contraseñas no coinciden. Escríbela otra vez.')).toBeVisible()

  await page.getByLabel('Confirmar contraseña', { exact: true }).fill('clave1234')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByRole('heading', { name: 'Verifica tu correo' })).toBeVisible()
  await expect(page.getByText('nuevo@correo.com')).toBeVisible()

  // Reenviar queda en espera
  await page.getByRole('button', { name: 'Reenviar correo' }).click()
  await expect(page.getByText('Listo. Te enviamos otro correo.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Reenviar correo \(espera \d+ s\)/ })).toBeDisabled()

  // Cambiar correo conserva lo escrito
  await page.getByRole('link', { name: 'Cambiar dirección de correo' }).click()
  await expect(page.getByLabel('Correo electrónico')).toHaveValue('nuevo@correo.com')
  await page.goBack()

  // "Ya verifiqué" lleva a ingresar con el correo escrito
  await page.getByRole('button', { name: 'Ya verifiqué mi correo' }).click()
  await expect(page.getByRole('heading', { name: 'Bienvenido de nuevo' })).toBeVisible()
  await expect(page.getByLabel('Correo electrónico')).toHaveValue('nuevo@correo.com')

  // El enlace del correo inicia sesión y abre la configuración inicial con el nombre propuesto
  const created = db.users.find((u) => u.email === 'nuevo@correo.com')!
  await page.goto(emailLink('/bienvenida', created, 'signup'))
  await expect(page.getByRole('heading', { name: '¡Bienvenido a Cotiza!' })).toBeVisible()
  await page.getByRole('button', { name: 'Comenzar' }).click()
  await expect(page.getByLabel('¿Cómo te gustaría que te llamemos?')).toHaveValue('Joel Quispe')
})

test('cualquiera puede crear su cuenta sin invitación', async ({ page }) => {
  const db = await fresh(page, '/registro')
  await page.getByLabel('Nombre completo').fill('Persona Nueva')
  await page.getByLabel('Correo electrónico').fill('otro@gmail.com')
  await page.getByLabel('Contraseña', { exact: true }).fill('clave1234')
  await page.getByLabel('Confirmar contraseña', { exact: true }).fill('clave1234')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByRole('heading', { name: 'Verifica tu correo' })).toBeVisible()
  expect(db.users.some((u) => u.email === 'otro@gmail.com')).toBe(true)
})

test('si el registro se cierra (solo con invitación), lo explica sin culpar a la conexión', async ({ page }) => {
  const db = await fresh(page, '/registro')
  db.inviteOnly = true
  await page.getByLabel('Nombre completo').fill('Persona Sin Invitación')
  await page.getByLabel('Correo electrónico').fill('otro@correo.com')
  await page.getByLabel('Contraseña', { exact: true }).fill('clave1234')
  await page.getByLabel('Confirmar contraseña', { exact: true }).fill('clave1234')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'El registro está cerrado por ahora' })).toBeVisible()
  await expect(page).toHaveURL(/\/registro$/)
})

test('recuperar contraseña → enlace del correo → nueva contraseña → ingresar con ella', async ({ page }) => {
  const db = await fresh(page, '/login')
  await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click()
  await expect(page.getByRole('heading', { name: 'Recupera tu contraseña' })).toBeVisible()
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  await expect(page.getByText('Escribe tu correo electrónico.')).toBeVisible()
  await page.getByLabel('Correo electrónico').fill(ROSA.email)
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Revisa tu correo' })).toBeVisible()

  await page.goto(emailLink('/nueva-contrasena', db.users[0]!, 'recovery'))
  await expect(page.getByRole('heading', { name: 'Crea una nueva contraseña' })).toBeVisible()
  await page.getByLabel('Nueva contraseña', { exact: true }).fill('corta')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(page.getByText('Usa al menos 8 caracteres.')).toBeVisible()
  await page.getByLabel('Nueva contraseña', { exact: true }).fill('nueva-clave-2026')
  await page.getByLabel('Confirmar contraseña', { exact: true }).fill('nueva-clave-2026')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(page.getByRole('heading', { name: 'Bienvenido de nuevo' })).toBeVisible()
  await expect(page.getByText('Tu contraseña se guardó')).toBeVisible()
  expect(db.users[0]!.password).toBe('nueva-clave-2026')

  await page.getByLabel('Correo electrónico').fill(ROSA.email)
  await page.getByLabel('Contraseña', { exact: true }).fill('nueva-clave-2026')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Hola, Rosa', level: 1 })).toBeVisible()
})

test('sin enlace válido, /nueva-contrasena pide uno nuevo', async ({ page }) => {
  await fresh(page, '/nueva-contrasena')
  await expect(page.getByRole('heading', { name: 'Este enlace ya no sirve' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Pedir un enlace nuevo' })).toBeVisible()
})

test('ingresar: validaciones, contraseña incorrecta, Google no disponible y acceso correcto', async ({ page }) => {
  await fresh(page, '/login')
  await page.getByRole('button', { name: 'Continuar con Google' }).click()
  await expect(page.getByText(/El acceso con Google aún no está disponible/)).toBeVisible()

  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByText('Escribe tu correo electrónico.')).toBeVisible()
  await expect(page.getByText('Escribe tu contraseña.')).toBeVisible()

  const pass = page.getByLabel('Contraseña', { exact: true })
  await pass.fill('incorrecta')
  await expect(pass).toHaveAttribute('type', 'password')
  await page.getByRole('button', { name: 'Mostrar contraseña' }).click()
  await expect(pass).toHaveAttribute('type', 'text')

  await page.getByLabel('Correo electrónico').fill(ROSA.email)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'El correo o la contraseña no son correctos' })).toBeVisible()

  await pass.fill(ROSA.password)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Hola, Rosa', level: 1 })).toBeVisible()
})

test('cerrar sesión vuelve al acceso y protege las pantallas internas', async ({ page }) => {
  await enterApp(page)
  await page.goto('/configuracion/cuenta')
  // Para abrir rápido, la app recuerda en el dispositivo el nombre y la empresa del usuario…
  await expect.poll(() => page.evaluate(() => localStorage.getItem('cotiza.local.v1'))).toContain('Rosa')
  await tap(page.getByRole('button', { name: 'Cerrar sesión' }))
  // …y lo olvida al cerrar sesión.
  await expect.poll(() => page.evaluate(() => localStorage.getItem('cotiza.local.v1'))).toBeNull()
  await expect(page.getByRole('heading', { name: 'Bienvenido de nuevo' })).toBeVisible()
  await page.goto('/clientes')
  await expect(page).toHaveURL(/\/login$/)
})

test('sin registro pendiente, /verificar-correo lleva a crear cuenta', async ({ page }) => {
  await fresh(page, '/verificar-correo')
  await expect(page.getByRole('heading', { name: 'Crea tu cuenta' })).toBeVisible()
})

const AUTH_PAGES: { path: string; pending?: { name: string; email: string } }[] = [
  { path: '/login' },
  { path: '/registro' },
  { path: '/recuperar' },
  { path: '/nueva-contrasena' },
  { path: '/verificar-correo', pending: { name: 'Joel Quispe', email: 'joel@correo.com' } },
]

for (const { path, pending } of AUTH_PAGES) {
  test(`a11y y reflow ${path}`, async ({ page }) => {
    await fresh(page, path, pending)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForTimeout(600)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, 'la página no debe desbordarse horizontalmente').toBeLessThanOrEqual(1)
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([])
  })
}
