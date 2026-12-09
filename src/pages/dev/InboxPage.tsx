import { useState } from 'react'
import { Copy, Mail, MessageCircle, RotateCcw, Smartphone, BellRing } from 'lucide-react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { api, toastError } from '@/shared/api/client'
import { useInbox } from '@/shared/api/queries'
import { fmtDateTime } from '@/shared/lib/utils'
import { Badge, Button, Card, Input } from '@/shared/ui/primitives'
import { ConfirmDialog } from '@/shared/ui/overlays'
import { EmptyState, Logo } from '@/shared/ui/domain'
import { usePageTitle } from '@/features/auth/session'

/**
 * FE-038: dev-only Message Inbox. Shows every WhatsApp / SMS / email the backend would have sent, so OTPs,
 * reminders and prescriptions can be tested without paid SMS or real phone numbers. Not in production builds.
 */
export function InboxPage() {
  usePageTitle('Message inbox (dev)')
  const [q, setQ] = useState('')
  const inbox = useInbox(q)
  const qc = useQueryClient()
  const [confirmReset, setConfirmReset] = useState(false)
  const icon = { whatsapp: <MessageCircle className="size-4 text-success" />, sms: <Smartphone className="size-4" />, email: <Mail className="size-4 text-info" /> }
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
                api<{ sent: number }>('/dev/run-reminders', { method: 'POST', auth: 'none' })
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
        <Input placeholder="Filter by phone or email…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter by recipient" />
        <p className="text-xs text-muted-foreground">Refreshes every 5 seconds and instantly when a new message is sent.</p>
        {!inbox.data?.length && <EmptyState title="No messages yet" description="Send an OTP from the booking page or the patient portal, or finish a consultation." />}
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
                <span className="rounded-md bg-primary-soft px-3 py-1 font-mono text-xl font-semibold tracking-widest text-primary">{n.otp}</span>
                <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(n.otp!).then(() => toast.success('Code copied'))}>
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
          await api('/dev/reset', { method: 'POST', auth: 'none' })
          qc.clear()
          setConfirmReset(false)
          toast.success('Demo data reset')
        }}
      />
    </div>
  )
}
