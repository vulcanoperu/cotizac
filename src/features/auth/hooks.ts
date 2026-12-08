import { useNavigate } from 'react-router'
import { signOut } from '@/services/auth'

/** Cierra la sesión y vuelve al acceso. La caché y el borrador se limpian al cambiar la sesión. */
export function useSignOut() {
  const navigate = useNavigate()
  return async () => {
    try {
      await signOut()
    } finally {
      navigate('/login', { replace: true })
    }
  }
}
