/** Solo acepta rutas internas como destino de regreso (evita redirecciones abiertas). */
export function safeReturn(value: string | null): string | null {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : null
}

/** Texto del enlace de regreso según de dónde vino la persona (el inicio o una cotización). */
export function returnLabel(returnTo: string): string {
  return returnTo === '/' ? 'Volver al inicio' : 'Volver a la cotización'
}
