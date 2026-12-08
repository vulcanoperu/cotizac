/**
 * Errores con mensajes en lenguaje natural. Nunca se muestra al usuario
 * un mensaje técnico de PostgreSQL, Supabase o JavaScript.
 */
export type AppErrorCode =
  | 'limit_reached'
  | 'subscription_expired'
  | 'not_found'
  | 'invalid'
  | 'network'
  | 'forbidden'
  | 'email_not_confirmed'
  /** Un servicio opcional (p. ej. la consulta de RUC/DNI) no está activado */
  | 'unavailable'
  | 'unknown'

export class AppError extends Error {
  readonly code: AppErrorCode
  readonly title: string

  constructor(code: AppErrorCode, title: string, message: string) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.title = title
  }
}

export function toUserError(error: unknown): { title: string; message: string; code: AppErrorCode } {
  if (error instanceof AppError) return { title: error.title, message: error.message, code: error.code }
  if (import.meta.env.DEV) console.error(error)
  return {
    code: 'unknown',
    title: 'Algo no salió como esperábamos',
    message: 'Vuelve a intentarlo en unos segundos. Si continúa, revisa tu conexión a internet.',
  }
}
