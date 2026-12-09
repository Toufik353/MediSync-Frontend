import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Building2, ShieldCheck } from 'lucide-react'
import { api, toastError } from '@/shared/api/client'
import type { Patient } from '@/shared/api/types'
import { Button, Card } from '@/shared/ui/primitives'
import { ConfirmDialog } from '@/shared/ui/overlays'

export function PortalPrivacy({ patient }: { patient: Patient }) {
  const [ask, setAsk] = useState<null | 'export' | 'delete' | 'withdraw_consent'>(null)
  const m = useMutation({
    mutationFn: (type: 'export' | 'delete' | 'withdraw_consent') =>
      api<{ reference: string }>('/patient/data-request', {
        method: 'POST',
        auth: 'patient',
        body: { type, patientId: patient.id },
      }),
    onSuccess: (r) => {
      toast.success(`Request received. Reference ${r.reference}. The clinic will respond within 30 days.`)
      setAsk(null)
    },
    onError: toastError,
  })
  const copy = {
    export: {
      title: 'Request a copy of your data?',
      body: 'The clinic will send you a copy of all records it holds about this person.',
    },
    delete: {
      title: 'Request deletion?',
      body: 'The clinic will delete what the law allows. Medical records may need to be kept for a minimum period.',
    },
    withdraw_consent: {
      title: 'Withdraw consent?',
      body: 'The clinic will stop sending reminders and messages. You can still book appointments.',
    },
  }
  return (
    <Card className="grid gap-3 p-4">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-5 text-primary" />
        <b>Your data and consent</b>
      </div>
      <p className="text-sm text-muted-foreground">
        Under India's Digital Personal Data Protection Act you can ask for a copy of your data, ask for it to
        be deleted, or withdraw consent. Requests go to the clinic's privacy contact.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setAsk('export')}>
          Download my data
        </Button>
        <Button variant="outline" onClick={() => setAsk('withdraw_consent')}>
          Withdraw consent
        </Button>
        <Button variant="outline" className="text-danger" onClick={() => setAsk('delete')}>
          Request deletion
        </Button>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Building2 className="size-3.5" /> Records belong to {patient.name.split(' ')[0]}'s profile at this
        clinic only.
      </div>
      <ConfirmDialog
        open={!!ask}
        onOpenChange={(o) => !o && setAsk(null)}
        title={ask ? copy[ask].title : ''}
        description={ask ? copy[ask].body : ''}
        confirmLabel="Send request"
        tone={ask === 'delete' ? 'danger' : 'default'}
        loading={m.isPending}
        onConfirm={() => ask && m.mutate(ask)}
      />
    </Card>
  )
}
