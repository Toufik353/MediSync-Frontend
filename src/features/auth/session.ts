import { useEffect, useState } from 'react'
import { api, refreshSession } from '@/shared/api/client'
import type { LoginResult, StaffUser } from '@/shared/api/types'
import { publish } from '@/shared/lib/realtime'
import { usePatientSession, useStaffSession } from '@/shared/stores/session'
import { purgeSensitiveCache } from '@/app/queryClient'

export const authApi = {
  login: (email: string, password: string) =>
    api<LoginResult>('/auth/login', { method: 'POST', body: { email, password }, auth: 'none' }),
  verify2fa: (challengeId: string, code: string) =>
    api<{ accessToken: string; user: StaffUser }>('/auth/2fa/verify', {
      method: 'POST',
      body: { challengeId, code },
      auth: 'none',
    }),
  setupStart: (challengeId: string) =>
    api<{ otpauthUri: string; secret: string }>('/auth/2fa/setup/start', {
      method: 'POST',
      body: { challengeId },
      auth: 'none',
    }),
  setupVerify: (challengeId: string, code: string) =>
    api<{ accessToken: string; user: StaffUser; backupCodes: string[] }>('/auth/2fa/setup/verify', {
      method: 'POST',
      body: { challengeId, code },
      auth: 'none',
    }),
  forgot: (email: string) => api('/auth/forgot', { method: 'POST', body: { email }, auth: 'none' }),
  reset: (token: string, password: string) =>
    api('/auth/reset', { method: 'POST', body: { token, password }, auth: 'none' }),
  invite: (token: string) =>
    api<{ name: string; email: string; role: string; clinicName: string }>(`/auth/invite/${token}`, {
      auth: 'none',
    }),
  acceptInvite: (token: string, password: string) =>
    api<LoginResult>(`/auth/invite/${token}/accept`, { method: 'POST', body: { password }, auth: 'none' }),
  signup: (b: {
    clinicName: string
    name: string
    email: string
    password: string
    phone: string
    city: string
  }) => api<LoginResult>('/auth/signup', { method: 'POST', body: b, auth: 'none' }),
  unlock: (password: string) => api('/auth/unlock', { method: 'POST', body: { password } }),
}

/** Where a staff user lands after login. */
export function homeFor(user: StaffUser) {
  if (user.role === 'superadmin') return '/admin'
  return '/clinic'
}

export async function staffLogout() {
  const id = useStaffSession.getState().user?.id
  await api('/auth/logout', { method: 'POST', auth: 'none' }).catch(() => {})
  useStaffSession.getState().clearStaff()
  purgeSensitiveCache()
  publish({ type: 'session.logout', kind: 'staff', userId: id })
}

export async function patientLogout() {
  await api('/patient/auth/logout', { method: 'POST', auth: 'none' }).catch(() => {})
  usePatientSession.getState().clearPatient()
  purgeSensitiveCache()
}

/** On app load the access token is gone (memory only); try the refresh cookie once. */
export function useStaffBootstrap() {
  const token = useStaffSession((s) => s.accessToken)
  const [state, setState] = useState<'loading' | 'ready' | 'anonymous'>(token ? 'ready' : 'loading')
  useEffect(() => {
    if (token) {
      setState('ready')
      return
    }
    let alive = true
    refreshSession('staff').then((ok) => alive && setState(ok ? 'ready' : 'anonymous'))
    return () => {
      alive = false
    }
  }, [token])
  return state
}

export function usePatientBootstrap() {
  const token = usePatientSession((s) => s.accessToken)
  const [state, setState] = useState<'loading' | 'ready' | 'anonymous'>(token ? 'ready' : 'loading')
  useEffect(() => {
    if (token) {
      setState('ready')
      return
    }
    let alive = true
    refreshSession('patient').then((ok) => alive && setState(ok ? 'ready' : 'anonymous'))
    return () => {
      alive = false
    }
  }, [token])
  return state
}

/** Page titles stay generic so no patient data ends up in history, tabs or screen shares. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · MediSync`
  }, [title])
}
