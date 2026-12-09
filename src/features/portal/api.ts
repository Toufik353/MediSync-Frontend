import { api } from '@/shared/api/client'

export const portalQuery = <T,>(path: string, query?: Record<string, string | undefined>) =>
  api<T>(path, { auth: 'patient', query })
