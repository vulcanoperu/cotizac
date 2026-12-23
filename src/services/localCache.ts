/**
 * Datos pequeños del usuario recordados en este dispositivo para abrir la app al instante
 * (sin esperar al servidor). No son secretos: la seguridad sigue en la base de datos (RLS);
 * siempre se vuelven a pedir al servidor en segundo plano y se corrigen si cambiaron.
 * Se guardan por usuario y se borran al cerrar sesión o cambiar de usuario.
 */
const KEY = 'cotiza.local.v1'

interface LocalCache {
  userId: string
  companyId?: string
  profile?: { fullName: string; onboarded: boolean; isAdmin?: boolean }
  /** Ya tiene cotizaciones: el inicio no necesita esperar para saber si mostrar los primeros pasos. */
  hasQuotations?: boolean
  /** Ya revisó y guardó Mi negocio: no se le insiste con los datos opcionales que dejó vacíos (p. ej. sin RUC). */
  businessReviewed?: boolean
}

function read(): LocalCache | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as LocalCache) : null
  } catch {
    return null
  }
}

function write(userId: string, patch: Omit<Partial<LocalCache>, 'userId'>): void {
  try {
    const prev = read()
    const base = prev?.userId === userId ? prev : { userId }
    localStorage.setItem(KEY, JSON.stringify({ ...base, ...patch }))
  } catch {
    // Sin almacenamiento disponible (modo privado estricto): simplemente no se recuerda.
  }
}

export function readLocal<K extends 'companyId' | 'profile' | 'hasQuotations' | 'businessReviewed'>(userId: string, key: K): LocalCache[K] | undefined {
  const c = read()
  return c?.userId === userId ? c[key] : undefined
}

export function writeLocal<K extends 'companyId' | 'profile' | 'hasQuotations' | 'businessReviewed'>(userId: string, key: K, value: LocalCache[K]): void {
  write(userId, { [key]: value })
}

export function clearLocal(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // nada que borrar
  }
}
