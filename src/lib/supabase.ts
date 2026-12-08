import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { AppError } from './errors'

/**
 * Cliente de Supabase. Solo usa la URL y la clave PÚBLICA (anon/publishable):
 * la seguridad real está en RLS y en las funciones de la base de datos.
 * Nunca colocar aquí la service_role key.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isSupabaseConfigured = Boolean(url && anonKey)

const client: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        // Los enlaces de correo (verificación y recuperación) deben funcionar aunque
        // se abran en otro navegador o dispositivo: flujo implícito.
        flowType: 'implicit',
        storageKey: 'cotiza.auth',
      },
    })
  : null

export function getSupabase(): SupabaseClient {
  if (!client) {
    throw new AppError('unknown', 'Falta configurar la conexión', 'La aplicación aún no está conectada a la base de datos. Revisa el archivo .env.local.')
  }
  return client
}

/** Dirección pública de la app (para los enlaces de los correos). */
export function appUrl(path: string): string {
  return new URL(path, window.location.origin).toString()
}
