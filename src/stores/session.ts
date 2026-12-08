import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { queryClient } from '@/lib/queryClient'
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase'
import { useDraft } from '@/features/quotations/draftStore'
import { clearLocal } from '@/services/localCache'

/**
 * Sesión real de Supabase Auth, expuesta como estado de la app.
 * La sesión (tokens) la guarda supabase-js; aquí solo se refleja su estado.
 */
export type AuthStatus = 'loading' | 'signedOut' | 'signedIn'

export interface PendingSignup {
  name: string
  email: string
}

interface SessionState {
  status: AuthStatus
  userId: string | null
  email: string
  /** La sesión actual viene de un enlace de recuperación de contraseña */
  recovery: boolean
  /** Registro esperando la verificación del correo */
  pendingSignup: PendingSignup | null
  setPendingSignup: (data: PendingSignup | null) => void
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      status: isSupabaseConfigured ? 'loading' : 'signedOut',
      userId: null,
      email: '',
      recovery: false,
      pendingSignup: null,
      setPendingSignup: (pendingSignup) => set({ pendingSignup }),
    }),
    {
      name: 'cotiza.signup.v1',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ pendingSignup: s.pendingSignup }),
    },
  ),
)

let started = false

/** Escucha los cambios de sesión de Supabase. Se llama una vez al iniciar la app. */
export function startAuthListener(): void {
  if (started || !isSupabaseConfigured) return
  started = true
  getSupabase().auth.onAuthStateChange((event, session) => {
    const prev = useSession.getState()
    const userId = session?.user.id ?? null
    if (prev.userId !== userId) {
      // Otro usuario (o ninguno): nada de la caché ni del borrador anterior debe verse.
      queryClient.clear()
      if (prev.userId) {
        useDraft.getState().clear()
        clearLocal()
      }
    }
    useSession.setState({
      status: session ? 'signedIn' : 'signedOut',
      userId,
      email: session?.user.email ?? '',
      recovery: event === 'PASSWORD_RECOVERY' ? true : event === 'SIGNED_OUT' ? false : prev.recovery,
      pendingSignup: session ? null : prev.pendingSignup,
    })
  })
}
