import { useEffect, useState } from 'react'
import { Inbox, Smartphone } from 'lucide-react'
import { friendlyMessage } from '@/shared/api/client'
import { env } from '@/shared/lib/env'
import { usePatientSession } from '@/shared/stores/session'
import { Button, Card, Input } from '@/shared/ui/primitives'
import { CodeInput } from '@/shared/ui/domain'
import { bookingApi } from '@/features/booking/api'

export const LAST_CLINIC_KEY = 'medisync-last-clinic'

/** Phone OTP login for patients (portal, manage booking, joining a call). */
export function PatientOtpLogin({
  slug,
  title = 'Sign in with your mobile',
  subtitle,
}: {
  slug: string
  title?: string
  subtitle?: string
}) {
  const setPatient = usePatientSession((s) => s.setPatient)
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resendIn, setResendIn] = useState(0)
  const e164 = `+91${phone.replace(/\D/g, '').slice(-10)}`
  useEffect(() => {
    if (resendIn <= 0) return
    const t = setTimeout(() => setResendIn(resendIn - 1), 1000)
    return () => clearTimeout(t)
  }, [resendIn])

  const send = async () => {
    setBusy(true)
    setError(null)
    try {
      await bookingApi.sendOtp(e164, slug)
      setSent(true)
      setResendIn(30)
    } catch (e) {
      setError(friendlyMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="patient-ui mx-auto grid w-full max-w-sm gap-4 p-5">
      <div className="flex size-11 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Smartphone />
      </div>
      <div>
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="text-sm text-muted-foreground">
          {subtitle ?? 'We’ll send a one-time code on WhatsApp.'}
        </p>
      </div>
      {!sent ? (
        <form className="grid gap-3" onSubmit={(e) => (e.preventDefault(), void send())}>
          <div className="flex">
            <span className="flex items-center rounded-l-md border border-r-0 bg-muted px-3 text-sm">
              +91
            </span>
            <Input
              autoFocus
              inputMode="numeric"
              autoComplete="tel-national"
              className="h-11 rounded-l-none text-base"
              aria-label="Mobile number"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, ''))}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button size="lg" type="submit" loading={busy} disabled={phone.replace(/\D/g, '').length !== 10}>
            Send code
          </Button>
        </form>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            setError(null)
            try {
              setPatient(await bookingApi.verifyOtp(e164, slug, code))
              localStorage.setItem(LAST_CLINIC_KEY, slug)
            } catch (err) {
              setError(friendlyMessage(err))
              setCode('')
            } finally {
              setBusy(false)
            }
          }}
        >
          <CodeInput value={code} onChange={setCode} autoFocus />
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button size="lg" type="submit" loading={busy} disabled={code.length !== 6}>
            Verify
          </Button>
          <Button type="button" variant="ghost" disabled={resendIn > 0} onClick={send}>
            {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
          </Button>
          <button
            type="button"
            className="text-sm text-muted-foreground hover:underline"
            onClick={() => (setSent(false), setCode(''))}
          >
            Change number
          </button>
        </form>
      )}
      {env.VITE_USE_MOCKS && (
        <a
          href="/dev/inbox"
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-1.5 rounded-md bg-info-soft p-2 text-xs text-info"
        >
          <Inbox className="size-3.5" /> Demo: codes arrive in the Message Inbox (sign in there as Admin). Try
          98000 00001 (Meera, with a child on the same number).
        </a>
      )}
    </Card>
  )
}
