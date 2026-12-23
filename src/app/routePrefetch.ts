import { clientsPageParams } from '@/features/clients/hooks'
import { productsPageParams } from '@/features/products/hooks'
import { quotationsPageParams } from '@/features/quotations/hooks'
import { qk } from '@/lib/query-keys'
import { queryClient } from '@/lib/queryClient'
import * as api from '@/services/api'
import { useSession } from '@/stores/session'

/**
 * Al tocar un enlace, pide los datos de la pantalla de destino en ese mismo instante,
 * a la par que la animación de cambio de pantalla (en vez de esperar a que termine).
 * Usa exactamente los mismos filtros que la pantalla, así esta encuentra los datos listos.
 */
export function prefetchRoute(url: URL): void {
  const session = useSession.getState()
  if (session.userId) return run(url)
  // Al abrir la app, la sesión se reconoce un instante después: pedir los datos apenas esté.
  if (session.status !== 'loading') return
  const stop = useSession.subscribe((s) => {
    if (s.status === 'loading') return
    stop()
    if (s.userId) run(url)
  })
}

function run(url: URL): void {
  const sp = url.searchParams
  const fetch = (queryKey: readonly unknown[], queryFn: () => Promise<unknown>) => void queryClient.prefetchQuery({ queryKey, queryFn })

  switch (url.pathname) {
    case '/':
      fetch(qk.homeCounts, api.getHomeCounts)
      void queryClient.prefetchQuery({ queryKey: qk.company, queryFn: api.getCompany, staleTime: 5 * 60_000 })
      fetch(qk.activity('this-month'), () => api.getActivity('this-month'))
      break
    case '/clientes': {
      const p = clientsPageParams(sp)
      fetch(qk.clientList(p), () => api.listClients(p))
      break
    }
    case '/productos': {
      fetch(qk.productCategories, api.listProductCategories)
      // Con una categoría elegida, la pantalla necesita primero el árbol de categorías.
      if (!sp.get('cat')) {
        const p = { ...productsPageParams(sp), categoryIds: [] }
        fetch(qk.productList(p), () => api.listProducts(p))
      }
      break
    }
    case '/cotizaciones': {
      const p = quotationsPageParams(sp)
      fetch(qk.quotationList(p), () => api.listQuotations(p))
      break
    }
    default: {
      // Fichas: /clientes/:id, /clientes/:id/editar, /productos/:id/editar, /cotizaciones/:id
      const [section, id, extra] = url.pathname.split('/').filter(Boolean)
      if (!id || !UUID.test(id)) return
      if (section === 'clientes') fetch(qk.client(id), () => api.getClient(id))
      else if (section === 'productos' && extra === 'editar') fetch(qk.product(id), () => api.getProduct(id))
      else if (section === 'cotizaciones') fetch(qk.quotation(id), () => api.getQuotation(id))
    }
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
