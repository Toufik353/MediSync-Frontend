import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/shared/api/client'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Retry GETs twice, never on 4xx.
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
      refetchOnWindowFocus: true,
    },
    mutations: { retry: false },
  },
})

/** Logout or lock-out clears every patient record from memory (no query persistence for PHI). */
export function purgeSensitiveCache() {
  queryClient.clear()
}
