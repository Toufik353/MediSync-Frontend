import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { KeyRound } from 'lucide-react'
import { friendlyMessage } from '@/shared/api/client'
import { env } from '@/shared/lib/env'
import { useStaffSession } from '@/shared/stores/session'
import { Button } from '@/shared/ui/primitives'
import { CodeInput } from '@/shared/ui/domain'
import { authApi, homeFor, usePageTitle } from '@/features/auth/session'
import { DEMO_2FA_CODE } from '@/features/auth/demoAccounts'

export function TwoFactorPage() {
  usePageTitle('Two-factor verification')
  const { state } = useLocation() as { state: { challengeId?: string; next?: string } | null }
  const nav = useNavigate()
  const setStaff = useStaffSession((s) => s.setStaff)
  const [code, setCode] = useState('')
  const [useBackup, setUseBackup] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!state?.challengeId) return <Navigate to="/auth/login" replace />

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const r = await authApi.verify2fa(state.challengeId!, code.trim().toUpperCase())
      setStaff(r.accessToken, r.user)
      nav(state.next ?? homeFor(r.user), { replace: true })
    } catch (err) {
      setError(friendlyMessage(err))
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="flex size-11 items-center justify-center rounded-full bg-primary-soft text-primary">
        <KeyRound />
      </div>
      <div>
        <h1 className="text-2xl font-semibold">Two-factor verification</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {useBackup
            ? 'Enter one of your backup codes.'
            : 'Enter the 6-digit code from your authenticator app.'}
        </p>
      </div>
      {useBackup ? (
        <input
          className="h-12 rounded-md border bg-surface px-3 text-center font-mono text-lg uppercase tracking-widest"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-label="Backup code"
          autoFocus
          autoComplete="off"
        />
      ) : (
        <CodeInput value={code} onChange={(v) => setCode(v)} autoFocus />
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        loading={busy}
        disabled={useBackup ? code.length < 6 : code.length !== 6}
      >
        Verify
      </Button>
      <button
        type="button"
        className="text-sm text-primary hover:underline"
        onClick={() => (setUseBackup(!useBackup), setCode(''))}
      >
        {useBackup ? 'Use authenticator code' : 'Use a backup code instead'}
      </button>
      {env.VITE_USE_MOCKS && (
        <p className="rounded-md bg-info-soft p-2 text-center text-xs text-info">
          Demo mode: use code {DEMO_2FA_CODE}
        </p>
      )}
      <Link to="/auth/login" className="text-center text-sm text-muted-foreground hover:underline">
        Back to sign in
      </Link>
    </form>
  )
}
