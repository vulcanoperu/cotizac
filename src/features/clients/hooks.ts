import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useDraft } from '@/features/quotations/draftStore'
import { qk } from '@/lib/query-keys'
import * as api from '@/services/api'

/** Filtros de "Mis clientes" según la dirección (los usa la pantalla y la precarga al navegar). */
export function clientsPageParams(sp: URLSearchParams) {
  return { search: sp.get('q') ?? '', page: Number(sp.get('p') ?? '1') || 1, pageSize: 8, archived: sp.get('ver') === 'archivados' } satisfies api.ListClientsParams
}

export function useClientList(params: api.ListClientsParams) {
  return useQuery({ queryKey: qk.clientList(params), queryFn: () => api.listClients(params), placeholderData: keepPreviousData })
}

export function useClient(id: string | undefined) {
  return useQuery({ queryKey: qk.client(id ?? ''), queryFn: () => api.getClient(id!), enabled: Boolean(id) })
}

export function useClientStats(id: string | undefined) {
  return useQuery({ queryKey: qk.clientStats(id ?? ''), queryFn: () => api.getClientStats(id!), enabled: Boolean(id) })
}

/**
 * Datos de SUNAT/RENIEC para un RUC o DNI ya validado.
 * Cada número se consulta una sola vez por sesión (caché): el plan de Decolecta cobra por consulta.
 */
export function useDocumentLookup() {
  const qc = useQueryClient()
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const latest = useRef('')
  useEffect(() => () => clearTimeout(timer.current), [])
  const mutation = useMutation({
    mutationFn: (numero: string) =>
      qc.fetchQuery({ queryKey: qk.documentLookup(numero), queryFn: () => api.lookupDocument(numero), staleTime: Infinity, gcTime: Infinity, retry: false }),
  })
  /**
   * Busca `numero` (vacío = cancelar la búsqueda pendiente). Con `delayMs` espera antes
   * de buscar; una nueva llamada cancela la espera anterior.
   */
  const request = (numero: string, onFound: (data: Extract<api.DocumentLookup, { found: true }>) => void, delayMs = 0) => {
    clearTimeout(timer.current)
    latest.current = numero
    if (!numero) return
    const run = () =>
      mutation
        .mutateAsync(numero)
        // Solo se aplica si sigue siendo el último número pedido.
        .then((data) => {
          if (data.found && latest.current === numero) onFound(data)
        })
        .catch(() => undefined) // el error ya lo muestra el estado de la búsqueda
    if (delayMs > 0) timer.current = setTimeout(run, delayMs)
    else run()
  }
  return { ...mutation, request }
}

/**
 * Igual que `useDocumentLookup`, pero como consulta: busca `numero` (ya validado) en cuanto
 * deja de ser vacío. Comparte la caché con el formulario, así el mismo número no se cobra dos veces.
 */
export function useDocumentInfo(numero: string) {
  return useQuery({
    queryKey: qk.documentLookup(numero),
    queryFn: () => api.lookupDocument(numero),
    enabled: numero !== '',
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })
}

/** Prepara la búsqueda de RUC/DNI al abrir el formulario (una vez cada 5 minutos como máximo). */
export function useWarmDocumentLookup() {
  useQuery({ queryKey: ['document-lookup', 'warmup'], queryFn: () => api.warmDocumentLookup().then(() => true), staleTime: 5 * 60_000, retry: false })
}

function useInvalidateClients() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: qk.clients })
    void qc.invalidateQueries({ queryKey: qk.planUsage })
    void qc.invalidateQueries({ queryKey: qk.homeCounts })
  }
}

export function useCreateClient() {
  const invalidate = useInvalidateClients()
  return useMutation({ mutationFn: api.createClient, onSuccess: invalidate })
}

export function useUpdateClient(id: string) {
  const invalidate = useInvalidateClients()
  return useMutation({ mutationFn: (input: api.ClientInput) => api.updateClient(id, input), onSuccess: invalidate })
}

export function useArchiveClient() {
  const invalidate = useInvalidateClients()
  return useMutation({ mutationFn: ({ id, archived }: { id: string; archived: boolean }) => api.setClientArchived(id, archived), onSuccess: invalidate })
}

/** ¿Ya está en alguna cotización? Si no, se puede eliminar (si no, solo archivar). */
export function useClientInUse(id: string | undefined) {
  return useQuery({ queryKey: qk.clientInUse(id ?? ''), queryFn: () => api.isClientInUse(id!), enabled: Boolean(id) })
}

/** Elimina un cliente que nunca se usó. También lo quita de la cotización a medio hacer en este dispositivo. */
export function useDeleteClient() {
  const qc = useQueryClient()
  const invalidate = useInvalidateClients()
  return useMutation({
    mutationFn: api.deleteClient,
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: qk.client(id) })
      qc.removeQueries({ queryKey: qk.clientStats(id) })
      if (useDraft.getState().draft?.clientId === id) useDraft.getState().setClient(null)
      invalidate()
    },
  })
}
