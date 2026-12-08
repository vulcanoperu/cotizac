import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { PeriodKey } from '@/lib/dates'
import { qk } from '@/lib/query-keys'
import * as api from '@/services/api'

/** Cuántos clientes, productos y cotizaciones tiene registrados el negocio. */
export const useHomeCounts = () => useQuery({ queryKey: qk.homeCounts, queryFn: api.getHomeCounts })

/** Actividad comercial del período elegido en el inicio. */
export const useActivity = (period: PeriodKey) => useQuery({ queryKey: qk.activity(period), queryFn: () => api.getActivity(period), placeholderData: keepPreviousData })
