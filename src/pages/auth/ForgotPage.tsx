import { useState } from 'react'
import { Link } from 'react-router'
import { MailCheck } from 'lucide-react'
import { toastError } from '@/shared/api/client'
import { env } from '@/shared/lib/env'
import { Button, Field, Input } from '@/shared/ui/primitives'
import { authApi, usePageTitle } from '@/features/auth/session'

export function ForgotPage() {
  usePageTitle('Reset password')
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  if (sent)
    return (
      <div className="grid gap-3">
        <MailCheck className="size-8 text-primary" />
        <h1 className="text-2xl font-semibold">Check your email</h1>
        <p className="text-sm text-muted-foreground">
          If an account exists for that email, a reset link is on its way. It works for 30 minutes.
        </p>
        {env.VITE_USE_MOCKS && (
          <p className="rounded-md bg-info-soft p-2 text-xs text-info">
            Demo mode: open the{' '}
            <Link to="/dev/inbox" className="underline" target="_blank">
              Message Inbox
            </Link>{' '}
            to see the email.
          </p>
        )}
        <Link to="/auth/login" className="text-sm text-primary hover:underline">
          Back to sign in
        </Link>
      </div>
    )
  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          await authApi.forgot(email)
          setSent(true)
        } catch (err) {
          toastError(err)
        } finally {
          setBusy(false)
        }
      }}
    >
      <div>
        <h1 className="text-2xl font-semibold">Forgot password</h1>
        <p className="mt-1 text-sm text-muted-foreground">We’ll email you a link to set a new one.</p>
      </div>
      <Field label="Email" htmlFor="email">
        <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Button type="submit" loading={busy} disabled={!email}>
        Send reset link
      </Button>
      <Link to="/auth/login" className="text-center text-sm text-muted-foreground hover:underline">
        Back to sign in
      </Link>
    </form>
  )
}
