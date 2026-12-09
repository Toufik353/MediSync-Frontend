import { useState } from 'react'
import { Link } from 'react-router'
import { Copy, Mail, MessageCircle, RotateCcw, Smartphone, BellRing } from 'lucide-react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { api, toastError } from '@/shared/api/client'
import { useInbox } from '@/shared/api/queries'
import { fmtDateTime } from '@/shared/lib/utils'
import { Badge, Button, Card, Input } from '@/shared/ui/primitives'
import { ConfirmDialog } from '@/shared/ui/overlays'
import { EmptyState, Logo, PageSkeleton } from '@/shared/ui/domain'
import { usePageTitle, useStaffBootstrap } from '@/features/auth/session'
import { useStaffSession } from '@/shared/stores/session'

/**
 * FE-038: dev-only Message Inbox. Shows every WhatsApp / SMS / email the backend would have sent, so OTPs,
 * reminders and prescriptions can be tested without paid SMS or real phone numbers. Not in production builds.
 */
export function InboxPage() {
  usePageTitle('Message inbox (dev)')
  const boot = useStaffBootstrap()
  const role = useStaffSession((s) => s.user?.role)
  if (boot === 'loading') return <PageSkeleton />
  if (boot === 'anonymous' || (role !== 'admin' && role !== 'superadmin'))
    return <InboxGate signedIn={boot === 'ready'} />
  return <Inbox />
}

/** The inbox shows OTPs and patient messages, so only clinic admins (and support) may open it. */
function InboxGate({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="grid min-h-screen place-items-center bg-background p-4">
      <Card className="grid max-w-sm justify-items-center gap-3 p-6 text-center">
        <Logo />
        <h1 className="text-lg font-semibold">Message inbox is for admins</h1>
        <p className="text-sm text-muted-foreground">
          {signedIn
            ? 'Your account can’t open the inbox. Sign in as a clinic admin.'
            : 'It shows one-time codes and patient messages, so sign in as a clinic admin first.'}{' '}
          In the demo, use the <b>Admin</b> button on the sign-in page.
        </p>
        <Button asChild>
          <Link to="/auth/login?next=/dev/inbox">Sign in as admin</Link>
        </Button>
        <p className="text-xs text-muted-foreground">
          Tip: keep the inbox in its own tab. Each tab has its own sign-in, so you can be a patient in another
          tab.
        </p>
      </Card>
    </div>
  )
}

function Inbox() {
  const [q, setQ] = useState('')
  const inbox = useInbox(q)
  const qc = useQueryClient()
  const [confirmReset, setConfirmReset] = useState(false)
  const icon = {
    whatsapp: <MessageCircle className="size-4 text-success" />,
    sms: <Smartphone className="size-4" />,
    email: <Mail className="size-4 text-info" />,
  }
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-surface">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 p-4">
          <Logo />
          <Badge variant="warning">Dev only</Badge>
          <h1 className="font-semibold">Message inbox</h1>
          <div className="ml-auto flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                api<{ sent: number }>('/dev/run-reminders', { method: 'POST' })
                  .then((r) => toast.success(`${r.sent} reminder(s) sent`))
                  .catch(toastError)
              }
            >
              <BellRing /> Run reminders now
            </Button>
            <Button variant="outline" size="sm" onClick={() => setConfirmReset(true)}>
              <RotateCcw /> Reset demo data
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto grid max-w-4xl gap-3 p-4">
        <Input
          placeholder="Filter by phone or email…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Filter by recipient"
        />
        <p className="text-xs text-muted-foreground">
          Refreshes every 5 seconds and instantly when a new message is sent.
        </p>
        {!inbox.data?.length && (
          <EmptyState
            title="No messages yet"
            description="Send an OTP from the booking page or the patient portal, or finish a consultation."
          />
        )}
        {inbox.data?.map((n) => (
          <Card key={n.id} className="grid gap-2 p-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {icon[n.channel]}
              <span className="font-medium tabular-nums">{n.recipient}</span>
              <Badge variant="muted">{n.template}</Badge>
              <Badge variant={n.status === 'failed' ? 'danger' : 'success'}>{n.status}</Badge>
              <span className="ml-auto text-xs text-muted-foreground">{fmtDateTime(n.createdAt)}</span>
            </div>
            <p className="text-sm">{n.text}</p>
            {n.otp && (
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-primary-soft px-3 py-1 font-mono text-xl font-semibold tracking-widest text-primary">
                  {n.otp}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    navigator.clipboard.writeText(n.otp!).then(() => toast.success('Code copied'))
                  }
                >
                  <Copy /> Copy
                </Button>
              </div>
            )}
          </Card>
        ))}
      </main>
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset all demo data?"
        description="Every mock record goes back to the starting seed and all tabs are signed out. This only affects this browser."
        confirmLabel="Reset"
        onConfirm={async () => {
          await api('/dev/reset', { method: 'POST' })
          qc.clear()
          setConfirmReset(false)
          toast.success('Demo data reset')
        }}
      />
    </div>
  )
}
