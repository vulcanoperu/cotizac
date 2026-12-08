import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { qk } from '@/lib/query-keys'
import * as api from '@/services/api'
import type { PeriodKey } from '@/lib/dates'
import type { QuotationStatus } from '@/types/domain'

/** Cuántos clientes y productos muestran de entrada los buscadores del asistente. */
export const CLIENT_PICKER_PAGE_SIZE = 6
export const PRODUCT_PICKER_PAGE_SIZE = 5

/**
 * Pide de una vez las listas que usa el asistente (clientes del paso 1 y productos del paso 2),
 * a la par que la configuración: así no se espera una cosa tras otra.
 */
export function usePrefetchWizardLists() {
  const qc = useQueryClient()
  useEffect(() => {
    const clients = { search: '', page: 1, pageSize: CLIENT_PICKER_PAGE_SIZE }
    const products = { search: '', page: 1, pageSize: PRODUCT_PICKER_PAGE_SIZE }
    void qc.prefetchQuery({ queryKey: qk.clientList(clients), queryFn: () => api.listClients(clients) })
    void qc.prefetchQuery({ queryKey: qk.productList(products), queryFn: () => api.listProducts(products) })
  }, [qc])
}

/** Filtros de "Mis cotizaciones" según la dirección (los usa la pantalla y la precarga al navegar). */
export function quotationsPageParams(sp: URLSearchParams) {
  return {
    search: sp.get('q') ?? '',
    status: (sp.get('estado') as QuotationStatus | null) ?? 'all',
    period: (sp.get('periodo') as PeriodKey | null) ?? 'all',
    archived: sp.get('ver') === 'archivadas',
    page: Number(sp.get('p') ?? '1') || 1,
    pageSize: 8,
  } satisfies api.ListQuotationsParams
}

export function useQuotationList(params: api.ListQuotationsParams, enabled = true) {
  return useQuery({ queryKey: qk.quotationList(params), queryFn: () => api.listQuotations(params), placeholderData: keepPreviousData, enabled })
}

export function useQuotation(id: string | undefined) {
  return useQuery({ queryKey: qk.quotation(id ?? ''), queryFn: () => api.getQuotation(id!), enabled: Boolean(id) })
}

function useInvalidateQuotations() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: qk.quotations })
    void qc.invalidateQueries({ queryKey: qk.planUsage })
    void qc.invalidateQueries({ queryKey: qk.homeCounts })
    void qc.invalidateQueries({ queryKey: qk.clients })
  }
}

export function useSaveDraft() {
  const invalidate = useInvalidateQuotations()
  return useMutation({ mutationFn: api.saveDraft, onSuccess: invalidate })
}

export function useIssueQuotation() {
  const invalidate = useInvalidateQuotations()
  return useMutation({ mutationFn: api.issueQuotation, onSuccess: invalidate })
}

export function useChangeStatus() {
  const invalidate = useInvalidateQuotations()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: QuotationStatus }) => api.changeQuotationStatus(id, status),
    onSuccess: invalidate,
  })
}

export function useDuplicateQuotation() {
  const invalidate = useInvalidateQuotations()
  return useMutation({ mutationFn: api.duplicateQuotation, onSuccess: invalidate })
}

export function useUpdateIssued() {
  const invalidate = useInvalidateQuotations()
  return useMutation({ mutationFn: api.updateIssuedQuotation, onSuccess: invalidate })
}

/** Archiva o restaura (las que el cliente ya recibió). */
export function useArchiveQuotation() {
  const invalidate = useInvalidateQuotations()
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) => api.setQuotationArchived(id, archived),
    onSuccess: invalidate,
  })
}

/** Elimina un borrador o una emitida. La lista y los contadores se actualizan después. */
export function useDeleteQuotation() {
  const invalidate = useInvalidateQuotations()
  return useMutation({ mutationFn: api.deleteQuotation, onSuccess: invalidate })
}

/** ¿Eliminarla libera su número? Solo si no hay emitidas con un número posterior. */
export function useHasLaterQuotations(numberSeq: number | null, enabled: boolean) {
  return useQuery({
    queryKey: qk.laterQuotations(numberSeq ?? 0),
    queryFn: () => api.hasLaterQuotations(numberSeq!),
    enabled: enabled && numberSeq !== null,
  })
}
