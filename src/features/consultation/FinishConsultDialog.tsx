import { useState } from 'react'
import { AlertTriangle, Mail, MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { useFinishVisit, type ConsultationPayload } from '@/shared/api/queries'
import { ApiError, friendlyMessage } from '@/shared/api/client'
import { addDays, clinicDay, cn } from '@/shared/lib/utils'
import { Button, Checkbox } from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'
import { DatePicker } from '@/shared/ui/DateTimePicker'

export function FinishConsultDialog({
  open,
  onOpenChange,
  data,
  hasRx,
  onDone,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  data: ConsultationPayload
  hasRx: boolean
  onDone: (rxId: string | null) => void
}) {
  const finish = useFinishVisit()
  const [follow, setFollow] = useState<string>('')
  const [wa, setWa] = useState(true)
  const [email, setEmail] = useState(!!data.patient.email)
  const today = clinicDay()
  const chips: [string, number][] = [
    ['3 days', 3],
    ['1 week', 7],
    ['2 weeks', 14],
    ['1 month', 30],
  ]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Finish consultation"
        description={`${data.patient.name} · ${data.appointment.doctor.name}`}
      >
        <div className="grid gap-4">
          {data.patient.allergies.length > 0 && (
            <p className="flex items-center gap-2 rounded-md bg-danger-soft p-2 text-sm text-danger">
              <AlertTriangle className="size-4" /> Allergies: {data.patient.allergies.join(', ')}. Check the
              prescription.
            </p>
          )}
          <div className="grid gap-2">
            <span className="text-sm font-medium">Follow-up</span>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant={!follow ? 'default' : 'outline'} onClick={() => setFollow('')}>
                None
              </Button>
              {chips.map(([l, d]) => (
                <Button
                  key={l}
                  size="sm"
                  variant={follow === addDays(today, d) ? 'default' : 'outline'}
                  onClick={() => setFollow(addDays(today, d))}
                >
                  {l}
                </Button>
              ))}
              <DatePicker
                className="h-8 w-48"
                min={today}
                value={follow}
                onChange={setFollow}
                aria-label="Follow-up date"
                placeholder="Follow-up date"
              />
            </div>
          </div>
          {hasRx && (
            <div className="grid gap-2">
              <span className="text-sm font-medium">Send prescription to the patient</span>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={wa} onChange={(e) => setWa(e.target.checked)} />{' '}
                <MessageCircle className="size-4 text-success" /> WhatsApp ({data.patient.phone})
              </label>
              <label className={cn('flex items-center gap-2 text-sm', !data.patient.email && 'opacity-60')}>
                <Checkbox
                  checked={email}
                  disabled={!data.patient.email}
                  onChange={(e) => setEmail(e.target.checked)}
                />{' '}
                <Mail className="size-4 text-info" /> Email{' '}
                {data.patient.email ? `(${data.patient.email})` : '(no email on file)'}
              </label>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Finishing locks the visit notes and the prescription. You can still issue a revised version later.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Keep editing
            </Button>
            <Button
              loading={finish.isPending}
              onClick={() =>
                finish.mutate(
                  {
                    visitId: data.visit.id,
                    followUpDate: follow || null,
                    send: [...(wa ? ['whatsapp' as const] : []), ...(email ? ['email' as const] : [])],
                  },
                  {
                    onSuccess: (r) => {
                      toast.success(
                        hasRx ? 'Consultation finished. Prescription sent.' : 'Consultation finished',
                      )
                      onDone(r.prescription?.id ?? null)
                    },
                    onError: (e) => toast.error(e instanceof ApiError ? e.message : friendlyMessage(e)),
                  },
                )
              }
            >
              Finalise {hasRx ? 'and send' : ''}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
