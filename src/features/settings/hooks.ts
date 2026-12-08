import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '@/lib/query-keys'
import * as api from '@/services/api'
import { useSession } from '@/stores/session'

/** Perfil del usuario con sesión (incluye si terminó la configuración inicial). */
export function useProfile() {
  const signedIn = useSession((s) => s.status === 'signedIn')
  // Lo recordado en este dispositivo abre la app al instante; el servidor lo confirma enseguida.
  return useQuery({ queryKey: qk.profile, queryFn: api.getProfile, staleTime: 5 * 60_000, enabled: signedIn, placeholderData: api.rememberedProfile })
}

export function useCompany() {
  const signedIn = useSession((s) => s.status === 'signedIn')
  return useQuery({ queryKey: qk.company, queryFn: api.getCompany, staleTime: 5 * 60_000, enabled: signedIn })
}
export const useQuoteSettings = () => useQuery({ queryKey: qk.quoteSettings, queryFn: api.getQuoteSettings, staleTime: 5 * 60_000 })
export const useQuotationNumbering = () => useQuery({ queryKey: qk.numbering, queryFn: api.getQuotationNumbering })
export const usePlanUsage = () => useQuery({ queryKey: qk.planUsage, queryFn: api.getPlanUsage })

export function useUpdateCompany() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.updateCompany,
    onSuccess: (data) => qc.setQueryData(qk.company, data),
  })
}

export function useUpdateQuoteSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.updateQuoteSettings,
    onSuccess: (data) => qc.setQueryData(qk.quoteSettings, data),
  })
}

export function useSetStartNumber() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.setQuotationStartNumber,
    onSuccess: (data) => qc.setQueryData(qk.numbering, data),
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.updateProfile,
    onSuccess: (data) => qc.setQueryData(qk.profile, data),
  })
}

export function useCompleteOnboarding() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.completeOnboarding,
    onSuccess: (data) => qc.setQueryData(qk.profile, data),
  })
}
