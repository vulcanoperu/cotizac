/** Solo acepta rutas internas como destino de regreso (evita redirecciones abiertas). */
export function safeReturn(value: string | null): string | null {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : null
}
