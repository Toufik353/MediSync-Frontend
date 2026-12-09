import { toast } from 'sonner'
import { env } from '@/shared/lib/env'
import { usePatientSession, useStaffSession } from '@/shared/stores/session'
import type { ApiErrorBody } from './types'

export type AuthKind = 'staff' | 'patient' | 'none'

export class ApiError extends Error {
  code: string
  status: number
  requestId?: string
  fields?: Record<string, string>
  constructor(status: number, body: ApiErrorBody) {
    super(body.message)
    this.status = status
    this.code = body.code
    this.requestId = body.requestId
    this.fields = body.fields
  }
}

/** Backend error code → friendly message (FE-003). Unknown codes fall back to a generic message + request id. */
const FRIENDLY: Record<string, string> = {
  SLOT_TAKEN: 'Sorry, that slot was just booked by someone else. Please pick another time.',
  HOLD_EXPIRED: 'Your slot hold expired. Please pick a slot again.',
  PLAN_LIMIT: 'Your plan limit is reached. Upgrade the plan to add more doctors.',
  READ_ONLY: 'Your clinic is in read-only mode until the subscription is renewed.',
  VALIDATION: 'Please check the highlighted fields.',
  INVALID_CREDENTIALS: 'Email or password is incorrect.',
  INVALID_OTP: 'That code is not correct. Please try again.',
  OTP_EXPIRED: 'That code has expired. Request a new one.',
  TOO_MANY_ATTEMPTS: 'Too many attempts. Please wait a few minutes.',
  FORBIDDEN: 'You do not have permission to do that.',
  NOT_FOUND: 'We could not find that record.',
  DUPLICATE_PATIENT: 'A patient with this phone and name already exists.',
  JOIN_WINDOW_CLOSED: 'The call can be joined from 15 minutes before the appointment.',
}

export function friendlyMessage(err: unknown) {
  if (err instanceof ApiError) {
    return (
      FRIENDLY[err.code] ??
      `${err.message || 'Something went wrong.'}${err.requestId ? ` (ref ${err.requestId})` : ''}`
    )
  }
  if (err instanceof TypeError) return 'Network problem. Check your connection and try again.'
  return 'Something went wrong. Please try again.'
}

export function toastError(err: unknown) {
  toast.error(friendlyMessage(err))
}

// One shared refresh promise per session kind: concurrent 401s wait on it, then retry once.
const refreshing: Partial<Record<'staff' | 'patient', Promise<boolean>>> = {}

async function refresh(kind: 'staff' | 'patient') {
  refreshing[kind] ??= (async () => {
    try {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/${kind === 'staff' ? 'auth' : 'patient/auth'}/refresh`,
        {
          method: 'POST',
          credentials: 'include',
        },
      )
      if (!res.ok) return false
      const body = await res.json()
      if (kind === 'staff') useStaffSession.getState().setStaff(body.accessToken, body.user)
      else usePatientSession.getState().setPatient(body)
      return true
    } catch {
      return false
    } finally {
      setTimeout(() => delete refreshing[kind], 0)
    }
  })()
  return refreshing[kind]!
}

export { refresh as refreshSession }

let onAuthLost: (kind: 'staff' | 'patient') => void = () => {}
export function setAuthLostHandler(fn: (kind: 'staff' | 'patient') => void) {
  onAuthLost = fn
}

function tokenFor(kind: AuthKind) {
  if (kind === 'staff') return useStaffSession.getState().accessToken
  if (kind === 'patient') return usePatientSession.getState().accessToken
  return null
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  auth?: AuthKind
  query?: Record<string, string | number | boolean | undefined | null>
}

export async function api<T>(path: string, opts: RequestOptions = {}, retried = false): Promise<T> {
  const { method = 'GET', body, auth = 'staff', query } = opts
  const qs = query
    ? '?' +
      new URLSearchParams(
        Object.entries(query)
          .filter(([, v]) => v !== undefined && v !== null && v !== '')
          .map(([k, v]) => [k, String(v)]),
      ).toString()
    : ''
  const headers: Record<string, string> = { 'X-Request-Id': crypto.randomUUID().slice(0, 8) }
  const token = tokenFor(auth)
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await fetch(`${env.VITE_API_BASE_URL}${path}${qs}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'include',
  })

  if (res.status === 401 && auth !== 'none' && !retried) {
    const ok = await refresh(auth)
    if (ok) return api<T>(path, opts, true)
    onAuthLost(auth)
  }
  if (!res.ok) {
    let errBody: ApiErrorBody = { code: 'UNKNOWN', message: res.statusText }
    try {
      errBody = await res.json()
    } catch {
      /* non-JSON error */
    }
    throw new ApiError(res.status, errBody)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}
