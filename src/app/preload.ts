import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { qk } from '@/lib/query-keys'
import * as api from '@/services/api'

/** Pantallas más usadas: su código se descarga cuando la app está quieta, para que abran al instante. */
const SCREENS: (() => unknown)[] = [
  () => import('./routePrefetch'),
  () => import('@/features/dashboard/HomePage'),
  () => import('@/features/clients/ClientsPage'),
  () => import('@/features/products/ProductsPage'),
  () => import('@/features/quotations/QuotationsPage'),
  () => import('@/features/quotations/wizard/WizardPage'),
  () => import('@/features/clients/ClientProfilePage'),
  () => import('@/features/clients/ClientFormPage'),
  () => import('@/features/products/ProductFormPage'),
  () => import('@/features/quotations/QuotationDetailPage'),
  () => import('@/features/settings/SettingsPage'),
]

type IdleWindow = Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }

/** No gastar datos móviles si el usuario pidió ahorrarlos o la conexión es muy lenta. */
function saveData(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  return Boolean(c?.saveData || c?.effectiveType === 'slow-2g' || c?.effectiveType === '2g')
}

/**
 * Tras mostrar la app, en momentos libres: descarga las demás pantallas y la configuración
 * de cotizaciones (la usa "Crear cotización"). No compite con lo que se está mostrando.
 */
export function useIdlePreload() {
  const qc = useQueryClient()
  useEffect(() => {
    if (saveData()) return
    const w = window as IdleWindow
    const queue: (() => unknown)[] = [() => void qc.prefetchQuery({ queryKey: qk.quoteSettings, queryFn: api.getQuoteSettings, staleTime: 5 * 60_000 }), ...SCREENS]
    let handle: number | undefined
    let cancelled = false
    const schedule = (fn: () => void) => {
      handle = w.requestIdleCallback ? w.requestIdleCallback(fn, { timeout: 3000 }) : window.setTimeout(fn, 300)
    }
    const step = () => {
      if (cancelled) return
      const next = queue.shift()
      if (!next) return
      void Promise.resolve()
        .then(next)
        .catch(() => undefined)
      schedule(step)
    }
    // Empezar después de que la primera pantalla termine de cargar.
    const start = window.setTimeout(() => schedule(step), 1200)
    return () => {
      cancelled = true
      window.clearTimeout(start)
      if (handle !== undefined) {
        if (w.cancelIdleCallback) w.cancelIdleCallback(handle)
        else window.clearTimeout(handle)
      }
    }
  }, [qc])
}
