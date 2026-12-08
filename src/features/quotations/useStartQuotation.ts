import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { qk } from '@/lib/query-keys'
import * as api from '@/services/api'
import type { QuoteDraft } from '@/types/domain'
import { useDraft } from './draftStore'

export function isDraftInProgress(d: QuoteDraft | null): boolean {
  return Boolean(d && (d.clientId || d.lines.length > 0))
}

/** Las cotizaciones se crean y editan siempre con el asistente paso a paso. */
export function quoteEditorPath(hasClient: boolean): string {
  return hasClient ? '/cotizaciones/nueva/productos' : '/cotizaciones/nueva/cliente'
}

/** Inicia (o continúa) una cotización con el asistente paso a paso. */
export function useStartQuotation() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  return async (opts: { clientId?: string; fresh?: boolean } = {}) => {
    const { clientId, fresh = true } = opts
    const store = useDraft.getState()
    if (fresh || !store.draft) {
      const settings = await qc.ensureQueryData({ queryKey: qk.quoteSettings, queryFn: api.getQuoteSettings })
      store.start(settings)
    }
    if (clientId) useDraft.getState().setClient(clientId)
    navigate(quoteEditorPath(Boolean(useDraft.getState().draft?.clientId)))
  }
}
