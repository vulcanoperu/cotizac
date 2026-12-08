import type { Locator, Page } from '@playwright/test'
import { createFakeDb, signInAs, installFakeSupabase, type FakeDb, type FakeUser } from './fakeSupabase'

/**
 * Entra a la app con una sesión iniciada contra el Supabase simulado.
 * Devuelve la base en memoria para poder inspeccionarla.
 */
export async function enterApp(page: Page, opts: { user?: FakeUser; empty?: boolean } = {}): Promise<FakeDb> {
  const db = await installFakeSupabase(page, createFakeDb(opts))
  await signInAs(page, db.users[0])
  return db
}

/** Toca un elemento después de centrarlo (en móvil hay barras fijas arriba y abajo). */
export async function tap(locator: Locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await locator.click()
}
