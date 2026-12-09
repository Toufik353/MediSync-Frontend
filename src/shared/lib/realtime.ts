/**
 * Realtime events. Production uses one Socket.IO connection per staff session joined to clinic:{id}
 * and doctor:{id} rooms. With the mock backend, the "server" broadcasts over a BroadcastChannel so the
 * same events reach every open tab. Consumers only see `subscribe`, so the swap is local to this file.
 */
export type RealtimeEvent =
  | { type: 'appointments.changed'; clinicId: string; appointmentId?: string }
  | { type: 'queue.changed'; clinicId: string; doctorId?: string }
  | { type: 'notifications.changed' }
  | { type: 'session.logout'; kind: 'staff' | 'patient' | 'all'; userId?: string }
  | { type: 'session.lock'; userId: string }

const NAME = 'medisync-realtime'
const sender = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(NAME) : null
const listeners = new Set<(e: RealtimeEvent) => void>()

if (typeof BroadcastChannel !== 'undefined') {
  const receiver = new BroadcastChannel(NAME)
  receiver.onmessage = (m) => listeners.forEach((l) => l(m.data as RealtimeEvent))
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
