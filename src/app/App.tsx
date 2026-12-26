import { useEffect } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'
import { Toaster } from 'sonner'
import { setAuthLostHandler } from '@/shared/api/client'
import { connectRealtime, disconnectRealtime, subscribe } from '@/shared/lib/realtime'
import { usePatientSession, useStaffSession } from '@/shared/stores/session'
import { queryClient, purgeSensitiveCache } from './queryClient'
import { router } from './router'

const isStaffArea = () => location.pathname.startsWith('/clinic') || location.pathname.startsWith('/admin')

setAuthLostHandler((kind) => {
  if (kind === 'staff') {
    useStaffSession.getState().clearStaff()
    purgeSensitiveCache()
    if (isStaffArea()) router.navigate('/auth/login')
  } else {
    usePatientSession.getState().clearPatient()
    purgeSensitiveCache()
  }
})

function RealtimeBridge() {
  const staffToken = useStaffSession((s) => s.accessToken)

  useEffect(() => {
    if (staffToken) connectRealtime(staffToken)
    else disconnectRealtime()
    return () => disconnectRealtime()
  }, [staffToken])

  useEffect(
    () =>
      subscribe((e) => {
        // Socket events patch the cache. With the mock we invalidate the affected queries; on reconnect a
        // real socket refetches active queries to cover missed events.
        if (e.type === 'appointments.changed' || e.type === 'queue.changed') {
          for (const k of ['appointments', 'appointment', 'slots', 'portal', 'call', 'payments'])
            queryClient.invalidateQueries({ queryKey: [k] })
        }
        if (e.type === 'notifications.changed') queryClient.invalidateQueries({ queryKey: ['devInbox'] })
        if (e.type === 'session.logout') {
          // Cross-tab logout (staff and patient sessions are separate).
          // Only tabs signed in as the same user follow (demo tabs can hold different roles).
          const me = useStaffSession.getState().user?.id
          const staffHit = e.kind === 'all' || (e.kind === 'staff' && (!e.userId || e.userId === me))
          if (staffHit) useStaffSession.getState().clearStaff()
          if (e.kind === 'all') usePatientSession.getState().clearPatient()
          if (staffHit || e.kind === 'all') purgeSensitiveCache()
          if (staffHit && isStaffArea()) router.navigate('/auth/login')
        }
        if (e.type === 'session.lock' && useStaffSession.getState().user?.id === e.userId) {
          useStaffSession.getState().setLocked(true)
          purgeSensitiveCache()
        }
      }),
    [],
  )
  return null
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RealtimeBridge />
      <RouterProvider router={router} />
      <Toaster position="top-right" richColors closeButton />
    </QueryClientProvider>
  )
}
