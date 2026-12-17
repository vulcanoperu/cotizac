import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useProfile } from '@/features/settings/hooks'
import { qk } from '@/lib/query-keys'
import * as api from '@/services/api'
import type { AccountStatus, AdminAccountDetail } from '@/types/domain'

/**
 * ¿Quien usa la app es administrador? `undefined` mientras se confirma con el servidor.
 * (La base de datos lo vuelve a comprobar en cada acción: esto solo decide qué se muestra.)
 */
export function useIsAdmin(): boolean | undefined {
  const { data: profile, isPlaceholderData } = useProfile()
  if (profile?.isAdmin) return true
  if (!profile || isPlaceholderData) return undefined
  return false
}

/** Filtros del panel según la dirección (?q=…&estado=…&p=…). */
export function adminPageParams(sp: URLSearchParams) {
  const raw = sp.get('estado')
  const status: AccountStatus | 'all' = raw === 'trial' || raw === 'active' || raw === 'expired' || raw === 'suspended' ? raw : 'all'
  return { search: sp.get('q') ?? '', status, page: Number(sp.get('p') ?? '1') || 1, pageSize: 20 } satisfies api.AdminListParams
}

export function useAdminStats(enabled = true) {
  return useQuery({ queryKey: qk.adminStats, queryFn: api.adminStats, enabled })
}

export function useAdminAccounts(params: api.AdminListParams, enabled = true) {
  return useQuery({ queryKey: qk.adminAccounts(params), queryFn: () => api.adminListAccounts(params), placeholderData: keepPreviousData, enabled })
}

export function useAdminAccount(id: string | undefined, enabled = true) {
  return useQuery({ queryKey: qk.adminAccount(id ?? ''), queryFn: () => api.adminGetAccount(id!), enabled: enabled && Boolean(id) })
}

export function usePlans() {
  return useQuery({ queryKey: qk.plans, queryFn: api.listPlans, staleTime: 10 * 60_000 })
}

/** Tras cada acción: la ficha queda con lo que devolvió la base; la lista y los números se recargan. */
function useAdminMutation<I>(fn: (input: I) => Promise<AdminAccountDetail>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (account) => {
      qc.setQueryData(qk.adminAccount(account.companyId), account)
      void qc.invalidateQueries({ queryKey: ['admin', 'accounts'] })
      void qc.invalidateQueries({ queryKey: qk.adminStats })
      // Si el administrador se cambió el plan a sí mismo, su propia pantalla "Mi plan" también.
      void qc.invalidateQueries({ queryKey: qk.planUsage })
    },
  })
}

export const useGrantPlan = () => useAdminMutation(api.adminGrantPlan)
export const useAddDays = () => useAdminMutation(api.adminAddDays)
export const useSetSuspended = () => useAdminMutation(api.adminSetSuspended)
