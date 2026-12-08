/**
 * Autenticación (Supabase Auth). Las pantallas usan estas funciones y nunca
 * ven errores técnicos: todo se traduce a AppError en lenguaje natural.
 */
import type { AuthError } from '@supabase/supabase-js'
import { AppError } from '@/lib/errors'
import { appUrl, getSupabase } from '@/lib/supabase'

const networkError = () => new AppError('network', 'No pudimos conectarnos', 'Revisa tu conexión a internet y vuelve a intentarlo.')

const rateLimited = () => new AppError('invalid', 'Demasiados intentos', 'Espera unos minutos antes de volver a intentarlo.')

/** Sin respuesta del servidor. (supabase-js también marca como "reintentable" los 5xx, que sí tienen estado.) */
function isNetwork(error: AuthError): boolean {
  return !error.status
}

function common(error: AuthError): AppError | null {
  if (isNetwork(error)) return networkError()
  if (error.status === 429 || error.code === 'over_request_rate_limit' || error.code === 'over_email_send_rate_limit') return rateLimited()
  if (error.code === 'weak_password') return new AppError('invalid', 'Elige otra contraseña', 'Usa al menos 8 caracteres y evita contraseñas muy comunes.')
  if (error.code === 'email_address_invalid') return new AppError('invalid', 'Revisa el correo', 'Escribe un correo válido, por ejemplo: nombre@correo.com')
  return null
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password })
  if (!error) return
  if (error.code === 'email_not_confirmed') {
    throw new AppError('email_not_confirmed', 'Falta verificar tu correo', 'Abre el enlace que te enviamos para activar tu cuenta.')
  }
  if (error.code === 'invalid_credentials' || error.status === 400) {
    throw new AppError('invalid', 'No pudimos ingresar', 'El correo o la contraseña no son correctos. Revísalos e inténtalo otra vez.')
  }
  throw common(error) ?? error
}

/**
 * Crea la cuenta. El registro es abierto (D-30); si el administrador lo cierra
 * ("solo con invitación"), la base rechaza los correos sin invitación (error 500 genérico).
 */
export async function signUp(input: { name: string; email: string; password: string }): Promise<void> {
  const { error } = await getSupabase().auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: { data: { full_name: input.name.trim() }, emailRedirectTo: appUrl('/bienvenida') },
  })
  if (!error) return
  const known = common(error)
  if (known) throw known
  if (error.code === 'user_already_exists') {
    throw new AppError('invalid', 'Ya tienes una cuenta', 'Este correo ya está registrado. Ingresa con tu contraseña o recupérala.')
  }
  if (error.code === 'signup_disabled') {
    throw new AppError('forbidden', 'El registro está cerrado', 'Por ahora solo pueden crear una cuenta las personas invitadas.')
  }
  if (/sending confirmation email/i.test(error.message)) {
    throw new AppError('unknown', 'No pudimos enviarte el correo', 'Tu cuenta no se creó. Vuelve a intentarlo en unos minutos.')
  }
  // Supabase responde "Database error saving new user" (500) cuando la base rechaza el alta (registro cerrado).
  if (/database error/i.test(error.message) || error.code === 'unexpected_failure') throw registrationClosed()
  throw error
}

/** El administrador cerró el registro (solo con invitación) y este correo no tiene una. */
function registrationClosed(): AppError {
  return new AppError(
    'forbidden',
    'El registro está cerrado por ahora',
    'En este momento solo pueden crear una cuenta las personas invitadas. Si te invitaron, revisa que el correo sea el mismo.',
  )
}

export async function resendSignupEmail(email: string): Promise<void> {
  const { error } = await getSupabase().auth.resend({ type: 'signup', email, options: { emailRedirectTo: appUrl('/bienvenida') } })
  if (error) throw common(error) ?? error
}

export async function sendRecoveryEmail(email: string): Promise<void> {
  const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: appUrl('/nueva-contrasena') })
  // No revelar si el correo tiene cuenta: solo se informan errores de red o de límite.
  if (error) {
    const known = common(error)
    if (known) throw known
  }
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await getSupabase().auth.updateUser({ password })
  if (!error) return
  if (error.code === 'same_password') {
    throw new AppError('invalid', 'Elige una contraseña distinta', 'La nueva contraseña debe ser diferente de la anterior.')
  }
  if (error.code === 'session_not_found' || error.code === 'session_expired' || error.status === 401) {
    throw new AppError('forbidden', 'El enlace venció', 'Pide un enlace nuevo para crear tu contraseña.')
  }
  throw common(error) ?? error
}

export async function signInWithGoogle(): Promise<void> {
  const { error } = await getSupabase().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: appUrl('/login') } })
  if (error) throw common(error) ?? error
}

export async function signOut(): Promise<void> {
  // 'local': cierra la sesión en este navegador aunque no haya conexión.
  await getSupabase().auth.signOut({ scope: 'local' })
}

/** Error devuelto por Supabase en la URL tras un acceso con Google fallido. */
export function authErrorFromUrl(): AppError | null {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, '') || window.location.search)
  const description = params.get('error_description')
  if (!description) return null
  if (/database error/i.test(description)) return registrationClosed()
  return new AppError('unknown', 'No pudimos ingresar', 'Vuelve a intentarlo. Si continúa, ingresa con tu correo y contraseña.')
}
