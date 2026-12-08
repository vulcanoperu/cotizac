import { z } from 'zod'

/** Mínimo para contraseñas nuevas (Supabase Auth se configurará igual en la Fase 3). */
export const PASSWORD_MIN = 8

const email = z
  .string()
  .trim()
  .min(1, { error: 'Escribe tu correo electrónico.' })
  .pipe(z.email({ error: 'Escribe un correo válido, por ejemplo: nombre@correo.com' }))

const newPassword = z.string().min(PASSWORD_MIN, { error: `Usa al menos ${PASSWORD_MIN} caracteres.` })

const MISMATCH = { error: 'Las contraseñas no coinciden. Escríbela otra vez.', path: ['confirm'] }

export const loginSchema = z.object({
  email,
  // Al ingresar no se aplican las reglas de creación: solo que no esté vacía.
  password: z.string().min(1, { error: 'Escribe tu contraseña.' }),
})
export type LoginValues = z.infer<typeof loginSchema>

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, { error: 'Escribe tu nombre completo.' }).max(80, { error: 'Usa como máximo 80 caracteres.' }),
    email,
    password: newPassword,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, MISMATCH)
export type SignupValues = z.infer<typeof signupSchema>

export const recoverSchema = z.object({ email })
export type RecoverValues = z.infer<typeof recoverSchema>

export const newPasswordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, MISMATCH)
export type NewPasswordValues = z.infer<typeof newPasswordSchema>
