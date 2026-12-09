import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import type { AppointmentWithRefs } from '@/shared/api/types'

export interface CallInfo {
  appointment: AppointmentWithRefs
  joinOpensAt: string
  canJoin: boolean
  consentGiven: boolean
  clinicName: string
}

export const useCallInfo = (id: string, auth: 'staff' | 'patient', enabled = true) =>
  useQuery({
    queryKey: ['call', id, auth],
    queryFn: () => api<CallInfo>(`/calls/${id}`, { auth }),
    enabled,
    retry: false,
  })

export const callApi = {
  consent: (id: string) => api(`/calls/${id}/consent`, { method: 'POST', auth: 'patient' }),
  waiting: (id: string) => api(`/calls/${id}/waiting`, { method: 'POST', auth: 'patient' }),
  stats: (id: string, body: { rttMs: number; reconnects: number; ok: boolean }, auth: 'staff' | 'patient') =>
    api(`/calls/${id}/stats`, { method: 'POST', body, auth }).catch(() => {}),
}
