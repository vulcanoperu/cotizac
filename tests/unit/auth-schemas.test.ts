import { describe, expect, it } from 'vitest'
import { loginSchema, newPasswordSchema, recoverSchema, signupSchema } from '@/features/auth/schemas'

const firstError = (r: { success: boolean; error?: { issues: { message: string; path: PropertyKey[] }[] } }) =>
  r.error?.issues.map((i) => `${i.path.join('.')}: ${i.message}`)

describe('validaciones de acceso', () => {
  it('login: correo válido y contraseña no vacía (sin reglas de creación)', () => {
    expect(loginSchema.safeParse({ email: 'a@b.pe', password: 'x' }).success).toBe(true)
    expect(firstError(loginSchema.safeParse({ email: '', password: '' }))).toEqual([
      'email: Escribe tu correo electrónico.',
      'password: Escribe tu contraseña.',
    ])
    expect(firstError(loginSchema.safeParse({ email: 'rosa@', password: 'x' }))).toEqual(['email: Escribe un correo válido, por ejemplo: nombre@correo.com'])
  })

  it('registro: nombre, mínimo 8 caracteres y confirmación igual', () => {
    const ok = { name: 'Joel Quispe', email: ' joel@correo.com ', password: 'clave1234', confirm: 'clave1234' }
    const r = signupSchema.safeParse(ok)
    expect(r.success).toBe(true)
    expect(r.data?.email).toBe('joel@correo.com')
    expect(firstError(signupSchema.safeParse({ ...ok, password: 'corta', confirm: 'corta' }))).toEqual(['password: Usa al menos 8 caracteres.'])
    expect(firstError(signupSchema.safeParse({ ...ok, confirm: 'otra-clave' }))).toEqual(['confirm: Las contraseñas no coinciden. Escríbela otra vez.'])
    expect(firstError(signupSchema.safeParse({ ...ok, name: ' J ' }))).toEqual(['name: Escribe tu nombre completo.'])
  })

  it('recuperar y nueva contraseña', () => {
    expect(recoverSchema.safeParse({ email: 'rosa@correo.com' }).success).toBe(true)
    expect(newPasswordSchema.safeParse({ password: 'nueva-clave', confirm: 'nueva-clave' }).success).toBe(true)
    expect(firstError(newPasswordSchema.safeParse({ password: 'nueva-clave', confirm: 'x' }))).toEqual([
      'confirm: Las contraseñas no coinciden. Escríbela otra vez.',
    ])
  })
})
