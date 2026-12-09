import { useEffect, useRef, useState } from 'react'
import { Lock } from 'lucide-react'
import { toastError } from '@/shared/api/client'
import { publish } from '@/shared/lib/realtime'
import { useStaffSession } from '@/shared/stores/session'
import { Button, Field, Input } from '@/shared/ui/primitives'
import { purgeSensitiveCache } from '@/app/queryClient'
import { authApi, staffLogout } from './session'

export const IDLE_MS = 15 * 60_000

/** Tracks pointer, key and visibility activity; after 15 minutes idle the screen locks (FE-005). */
export function useIdleLock(enabled: boolean) {
  const last = useRef(Date.now())
  useEffect(() => {
    if (!enabled) return
    const bump = () => (last.current = Date.now())
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }))
    const onVis = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVis)
    const check = () => {
      if (Date.now() - last.current > IDLE_MS && !useStaffSession.getState().locked) lockNow()
    }
    const t = setInterval(check, 10_000)
    return () => {
      events.forEach((e) => window.removeEventListener(e, bump))
      document.removeEventListener('visibilitychange', onVis)
      clearInterval(t)
    }
  }, [enabled])
}

export function lockNow() {
  const s = useStaffSession.getState()
  if (!s.user) return
  s.setLocked(true)
  purgeSensitiveCache()
  publish({ type: 'session.lock', userId: s.user.id })
}

export function LockScreen() {
  const user = useStaffSession((s) => s.user)
  const setLocked = useStaffSession((s) => s.setLocked)
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  if (!user) return null
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lock-title"
    >
      <form
        className="w-full max-w-sm rounded-xl border bg-surface p-6 shadow-2xl"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          try {
            await authApi.unlock(pw)
            setLocked(false)
            setPw('')
          } catch (err) {
            toastError(err)
          } finally {
            setBusy(false)
          }
        }}
      >
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Lock />
        </div>
        <h2 id="lock-title" className="text-center text-lg font-semibold">
          Screen locked
        </h2>
        <p className="mb-4 text-center text-sm text-muted-foreground">
          Locked to protect patient data. Signed in as {user.name}.
        </p>
        <Field label="Password" htmlFor="unlock-pw">
          <Input
            id="unlock-pw"
            type="password"
            autoFocus
            autoComplete="current-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
        </Field>
        <Button className="mt-4 w-full" type="submit" loading={busy} disabled={!pw}>
          Unlock
        </Button>
        <Button className="mt-2 w-full" type="button" variant="ghost" onClick={() => staffLogout()}>
          Not you? Sign out
        </Button>
      </form>
    </div>
  )
}
