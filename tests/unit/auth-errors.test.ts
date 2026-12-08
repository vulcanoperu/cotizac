/** Traducción de errores de Supabase Auth a mensajes en lenguaje natural. */
import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/lib/errors'

const auth = {
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  resetPasswordForEmail: vi.fn(),
}
vi.mock('@/lib/supabase', () => ({ getSupabase: () => ({ auth }), appUrl: (p: string) => `http://localhost${p}` }))

const { signIn, signUp, sendRecoveryEmail } = await import('@/services/auth')

async function errorOf(p: Promise<unknown>): Promise<AppError> {
  try {
    await p
  } catch (e) {
    return e as AppError
  }
  throw new Error('se esperaba un error')
}

const input = { name: 'Ana', email: 'ana@correo.pe', password: 'clave1234' }

describe('errores de acceso', () => {
  beforeEach(() => vi.resetAllMocks())

  it('registro rechazado por la base (500 "Database error saving new user", registro cerrado) lo explica, no culpa a la conexión', async () => {
    auth.signUp.mockResolvedValue({ data: {}, error: new AuthRetryableFetchError('Database error saving new user', 500) })
    expect((await errorOf(signUp(input))).title).toBe('El registro está cerrado por ahora')
  })

  it('si falla el envío del correo de confirmación lo dice', async () => {
    auth.signUp.mockResolvedValue({ data: {}, error: new AuthRetryableFetchError('Error sending confirmation email', 500) })
    expect((await errorOf(signUp(input))).title).toBe('No pudimos enviarte el correo')
  })

  it('sin conexión (estado 0) explica que no pudo conectarse', async () => {
    auth.signUp.mockResolvedValue({ data: {}, error: new AuthRetryableFetchError('Failed to fetch', 0) })
    expect((await errorOf(signUp(input))).code).toBe('network')
  })

  it('credenciales incorrectas y correo sin verificar', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: new AuthApiError('Invalid login credentials', 400, 'invalid_credentials') })
    expect((await errorOf(signIn('a@b.pe', 'x'))).message).toMatch(/correo o la contraseña no son correctos/)
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: new AuthApiError('Email not confirmed', 400, 'email_not_confirmed') })
    expect((await errorOf(signIn('a@b.pe', 'x'))).code).toBe('email_not_confirmed')
  })

  it('demasiados intentos', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: new AuthApiError('Too many', 429, 'over_request_rate_limit') })
    expect((await errorOf(signIn('a@b.pe', 'x'))).title).toBe('Demasiados intentos')
  })

  it('recuperar contraseña no revela si el correo existe', async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: new AuthApiError('User not found', 404, 'user_not_found') })
    await expect(sendRecoveryEmail('nadie@correo.pe')).resolves.toBeUndefined()
  })
})
