import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import QRCode from 'qrcode'
import { Copy, Download, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { friendlyMessage, toastError } from '@/shared/api/client'
import type { StaffUser } from '@/shared/api/types'
import { env } from '@/shared/lib/env'
import { downloadText } from '@/shared/lib/utils'
import { useStaffSession } from '@/shared/stores/session'
import { Button, Card, Checkbox } from '@/shared/ui/primitives'
import { CodeInput } from '@/shared/ui/domain'
import { authApi, homeFor, usePageTitle } from '@/features/auth/session'
import { DEMO_2FA_CODE } from '@/features/auth/demoAccounts'

/** Doctors and admins must set up TOTP: QR → verify → backup codes shown once. */
export function TwoFactorSetupPage() {
  usePageTitle('Set up two-factor')
  const { state } = useLocation() as { state: { challengeId?: string; next?: string } | null }
  const nav = useNavigate()
  const setStaff = useStaffSession((s) => s.setStaff)
  const [qr, setQr] = useState<string | null>(null)
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ token: string; user: StaffUser; codes: string[] } | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!state?.challengeId) return
    authApi
      .setupStart(state.challengeId)
      .then(async (r) => {
        setSecret(r.secret)
        setQr(await QRCode.toDataURL(r.otpauthUri, { margin: 1, width: 200 }))
      })
      .catch(toastError)
  }, [state?.challengeId])

  if (!state?.challengeId) return <Navigate to="/auth/login" replace />

  if (done) {
    return (
      <div className="grid gap-4">
        <div className="flex size-11 items-center justify-center rounded-full bg-success-soft text-success">
          <ShieldCheck />
        </div>
        <div>
          <h1 className="text-2xl font-semibold">Save your backup codes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Each code works once if you lose your phone. They will not be shown again.
          </p>
        </div>
        <Card className="grid grid-cols-2 gap-2 p-4 font-mono text-sm">
          {done.codes.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </Card>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => downloadText('medisync-backup-codes.txt', done.codes.join('\n'))}
          >
            <Download /> Download
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            onClick={() =>
              navigator.clipboard.writeText(done.codes.join('\n')).then(() => toast.success('Copied'))
            }
          >
            <Copy /> Copy
          </Button>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={saved} onChange={(e) => setSaved(e.target.checked)} /> I have saved these codes
          somewhere safe
        </label>
        <Button
          size="lg"
          disabled={!saved}
          onClick={() => {
            setStaff(done.token, done.user)
            nav(state.next ?? homeFor(done.user), { replace: true })
          }}
        >
          Continue
        </Button>
      </div>
    )
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError(null)
        try {
          const r = await authApi.setupVerify(state.challengeId!, code)
          setDone({ token: r.accessToken, user: r.user, codes: r.backupCodes })
        } catch (err) {
          setError(friendlyMessage(err))
        } finally {
          setBusy(false)
        }
      }}
    >
      <div>
        <h1 className="text-2xl font-semibold">Set up two-factor sign-in</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Required for doctors and admins. Scan with Google Authenticator, Microsoft Authenticator or Authy.
        </p>
      </div>
      <div className="flex justify-center rounded-lg border bg-white p-4">
        {qr ? (
          <img src={qr} alt="QR code for your authenticator app" className="size-48" />
        ) : (
          <div className="size-48 animate-pulse rounded bg-muted" />
        )}
      </div>
      {secret && (
        <p className="text-center text-xs text-muted-foreground">
          Can’t scan? Enter this key: <span className="font-mono">{secret}</span>
        </p>
      )}
      <CodeInput value={code} onChange={setCode} />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" loading={busy} disabled={code.length !== 6}>
        Verify and turn on
      </Button>
      {env.VITE_USE_MOCKS && (
        <p className="rounded-md bg-info-soft p-2 text-center text-xs text-info">
          Demo mode: use code {DEMO_2FA_CODE}
        </p>
      )}
    </form>
  )
}
