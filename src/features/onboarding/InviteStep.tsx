import { useState } from 'react'
import { toast } from 'sonner'
import { toastError } from '@/shared/api/client'
import { useInviteStaff, useStaff } from '@/shared/api/queries'
import { Badge, Button, Field, Input } from '@/shared/ui/primitives'

export function InviteStep({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const invite = useInviteStaff()
  const staff = useStaff()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const receptionists = staff.data?.filter((u) => u.role === 'receptionist') ?? []
  return (
    <div className="grid gap-4">
      <div>
        <h2 className="font-semibold">Invite your receptionist</h2>
        <p className="text-sm text-muted-foreground">
          They get an email to set a password. Receptionists see demographics and the queue, not clinical
          notes.
        </p>
      </div>
      {receptionists.map((r) => (
        <div key={r.id} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
          <span>
            {r.name} · {r.email}
          </span>
          <Badge variant={r.status === 'active' ? 'success' : 'warning'}>{r.status}</Badge>
        </div>
      ))}
      <form
        className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault()
          invite.mutate(
            { name, email, role: 'receptionist' },
            {
              onSuccess: () => {
                toast.success('Invite sent')
                setName('')
                setEmail('')
              },
              onError: toastError,
            },
          )
        }}
      >
        <Field label="Name" htmlFor="r-name">
          <Input id="r-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Email" htmlFor="r-email">
          <Input
            id="r-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>
        <Button type="submit" loading={invite.isPending}>
          Send invite
        </Button>
      </form>
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onNext}>{receptionists.length ? 'Continue' : 'Skip for now'}</Button>
      </div>
    </div>
  )
}
