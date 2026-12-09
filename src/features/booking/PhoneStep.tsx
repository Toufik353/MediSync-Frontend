import { useEffect, useState } from 'react'
import { Inbox } from 'lucide-react'
import { friendlyMessage } from '@/shared/api/client'
import { env } from '@/shared/lib/env'
import { usePatientSession } from '@/shared/stores/session'
import { Button, Card, Input } from '@/shared/ui/primitives'
import { CodeInput } from '@/shared/ui/domain'
import { bookingApi } from './api'
import { BackButton } from './BackButton'

export function PhoneStep({
  slug,
  step,
  onSent,
  onVerified,
  onBack,
}: {
  slug: string
  step: 'phone' | 'otp'
  onSent: () => void
  onVerified: () => void
  onBack: () => void
}) {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resendIn, setResendIn] = useState(0)
  const setPatient = usePatientSession((s) => s.setPatient)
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
      setResendIn(30)
      onSent()
    } catch (e) {
      setError(friendlyMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const verify = async () => {
    setBusy(true)
    setError(null)
    try {
      setPatient(await bookingApi.verifyOtp(e164, slug, code))
      onVerified()
    } catch (e) {
      setError(friendlyMessage(e))
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="grid gap-4 p-4">
      <BackButton onClick={onBack} label="Change time" />
      {step === 'phone' ? (
        <form className="grid gap-3" onSubmit={(e) => (e.preventDefault(), void send())}>
          <h2 className="font-semibold">Your mobile number</h2>
          <p className="text-sm text-muted-foreground">
            We’ll send a 6-digit code on WhatsApp to confirm it’s you.
          </p>
          <div className="flex">
            <span className="flex items-center rounded-l-md border border-r-0 bg-muted px-3 text-sm">
              +91
            </span>
            <Input
              inputMode="numeric"
              autoComplete="tel-national"
              autoFocus
              className="h-11 rounded-l-none text-base"
              placeholder="98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, ''))}
              aria-label="Mobile number"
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
        <form className="grid gap-3" onSubmit={(e) => (e.preventDefault(), void verify())}>
          <h2 className="font-semibold">Enter the code</h2>
          <p className="text-sm text-muted-foreground">Sent to {e164.replace('+91', '+91 ')} on WhatsApp.</p>
          <CodeInput value={code} onChange={setCode} autoFocus />
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button size="lg" type="submit" loading={busy} disabled={code.length !== 6}>
            Verify
          </Button>
          <Button type="button" variant="ghost" disabled={resendIn > 0 || busy} onClick={send}>
            {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
          </Button>
          {env.VITE_USE_MOCKS && (
            <a
              href="/dev/inbox"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-md bg-info-soft p-2 text-xs text-info"
            >
              <Inbox className="size-3.5" /> Demo: read the code in the Message Inbox (sign in there as Admin)
            </a>
          )}
        </form>
      )}
    </Card>
  )
}
