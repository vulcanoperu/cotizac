import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { qk } from '@/lib/query-keys'
import * as api from '@/services/api'
import { hasClient, useDraft } from './draftStore'

/** Las cotizaciones se crean y editan siempre con el asistente paso a paso. */
export function quoteEditorPath(clientReady: boolean): string {
  return clientReady ? '/cotizaciones/nueva/productos' : '/cotizaciones/nueva/cliente'
}

/**
 * Inicia (o continúa) una cotización con el asistente paso a paso.
 * `blank`: cotización en blanco (cliente e ítems escritos a mano, sin registrar nada).
 */
export function useStartQuotation() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  return async (opts: { clientId?: string; fresh?: boolean; blank?: boolean } = {}) => {
    const { clientId, fresh = true, blank = false } = opts
    const store = useDraft.getState()
    if (fresh || !store.draft) {
      const settings = await qc.ensureQueryData({ queryKey: qk.quoteSettings, queryFn: api.getQuoteSettings })
      if (blank) store.startBlank(settings)
      else store.start(settings)
    }
    if (clientId) useDraft.getState().setClient(clientId)
    navigate(quoteEditorPath(hasClient(useDraft.getState().draft)))
  }
}
