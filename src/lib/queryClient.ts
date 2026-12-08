import { QueryClient } from '@tanstack/react-query'

/** Caché de datos de la app. Se vacía al cambiar de usuario (ver stores/session). */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, gcTime: 5 * 60_000, retry: 1, refetchOnWindowFocus: false },
    mutations: { retry: 0 },
  },
})
