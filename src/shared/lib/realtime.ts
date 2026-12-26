import { io, type Socket } from 'socket.io-client'
import { env } from './env'

/**
 * Realtime events. Production uses one Socket.IO connection per staff session joined to user:{id},
 * clinic:{id}, and doctor:{id} rooms. With the mock backend, the "server" broadcasts over a
 * BroadcastChannel so the same events reach every open tab. Consumers only see `subscribe`.
 */
export type RealtimeEvent =
  | { type: 'appointments.changed'; clinicId: string; appointmentId?: string }
  | { type: 'queue.changed'; clinicId: string; doctorId?: string }
  | { type: 'notifications.changed' }
  | { type: 'session.logout'; kind: 'staff' | 'patient' | 'all'; userId?: string }
  | { type: 'session.lock'; userId: string }

const REALTIME_EVENT_NAMES: RealtimeEvent['type'][] = [
  'appointments.changed',
  'queue.changed',
  'notifications.changed',
  'session.logout',
  'session.lock',
]

const NAME = 'medisync-realtime'
const sender = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(NAME) : null
const listeners = new Set<(e: RealtimeEvent) => void>()

let socket: Socket | null = null
let activeToken: string | null = null

function dispatch(e: RealtimeEvent) {
  listeners.forEach((l) => l(e))
}

if (typeof BroadcastChannel !== 'undefined') {
  const receiver = new BroadcastChannel(NAME)
  receiver.onmessage = (m) => dispatch(m.data as RealtimeEvent)
}

export function resolveSocketOrigin(): string {
  const base = env.VITE_API_BASE_URL.trim()
  if (/^https?:\/\//i.test(base)) {
    return base.replace(/\/api\/?$/, '')
  }
  return typeof window !== 'undefined' ? window.location.origin : ''
}

/**
 * Connects the Socket.IO client using the staff access JWT (no-op in mock mode).
 * Calling again with the same token keeps the existing connection alive.
 */
export function connectRealtime(accessToken: string) {
  if (env.VITE_USE_MOCKS || !accessToken) return
  if (socket && activeToken === accessToken) return

  disconnectRealtime()
  activeToken = accessToken

  const s = io(resolveSocketOrigin(), {
    auth: { token: accessToken },
    withCredentials: true,
    transports: ['websocket', 'polling'],
  })

  for (const name of REALTIME_EVENT_NAMES) {
    s.on(name, (payload: RealtimeEvent) => {
      dispatch(payload?.type ? payload : ({ type: name } as RealtimeEvent))
    })
  }

  socket = s
}

export function disconnectRealtime() {
  activeToken = null
  if (socket) {
    socket.removeAllListeners()
    socket.disconnect()
    socket = null
  }
}

/** Server side (mock) or cross-tab: publish to every tab, including this one. */
export function publish(e: RealtimeEvent) {
  sender?.postMessage(e)
}

export function subscribe(fn: (e: RealtimeEvent) => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
