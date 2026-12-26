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

export interface CallTokenResponse {
  token: string
  url: string
  room: string
  identity: string
  role: 'doctor' | 'patient'
  iceServers: RTCIceServer[]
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
  token: (id: string, auth: 'staff' | 'patient') =>
    api<CallTokenResponse>(`/calls/${id}/token`, { method: 'POST', auth }),
  admit: (id: string) => api(`/calls/${id}/admit`, { method: 'POST', auth: 'staff' }),
  end: (id: string, reason: 'completed' | 'switched_to_phone' | 'failed' = 'completed') =>
    api(`/calls/${id}/end`, { method: 'POST', body: { reason }, auth: 'staff' }),
  stats: (id: string, body: { rttMs: number; reconnects: number; ok: boolean }, auth: 'staff' | 'patient') =>
    api(`/calls/${id}/stats`, { method: 'POST', body, auth }).catch(() => {}),
}
