import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { AppointmentWithRefs } from '@/shared/api/types'
import { useAppointmentAction, useSlots } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { clinicDay, fmtDateTime } from '@/shared/lib/utils'
import { Button, Field } from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'
import { SlotGrid } from '@/shared/ui/domain'
import { DatePicker } from '@/shared/ui/DateTimePicker'

/** FE-009: move an appointment to another free slot of the same doctor. The patient is told on WhatsApp. */
export function RescheduleDialog({
  appt,
  onOpenChange,
  onDone,
}: {
  appt: AppointmentWithRefs | null
  onOpenChange: (o: boolean) => void
  onDone?: () => void
}) {
  const [day, setDay] = useState(clinicDay())
  const [start, setStart] = useState<string | null>(null)
  const slots = useSlots(appt?.doctor.id, day, appt?.type)
  const action = useAppointmentAction()
  useEffect(() => {
    if (appt) {
      setDay(clinicDay(appt.start) < clinicDay() ? clinicDay() : clinicDay(appt.start))
      setStart(null)
    }
  }, [appt])

  return (
    <Dialog open={!!appt} onOpenChange={onOpenChange}>
      <DialogContent
        title="Reschedule appointment"
        description={
          appt ? `${appt.patient.name} with ${appt.doctor.name}, now ${fmtDateTime(appt.start)}` : undefined
        }
      >
        {appt && (
          <div className="grid gap-4">
            <Field label="New date">
              <DatePicker value={day} min={clinicDay()} onChange={(d) => (setDay(d), setStart(null))} />
            </Field>
            <div className="grid gap-1.5">
              <span className="text-sm font-medium">Free times</span>
              <SlotGrid
                slots={slots.data?.filter((s) => s.start !== appt.start)}
                loading={slots.isLoading}
                value={start}
                onChange={setStart}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                Keep current time
              </Button>
              <Button
                disabled={!start}
                loading={action.isPending}
                onClick={() =>
                  start &&
                  action.mutate(
                    { id: appt.id, action: 'reschedule', start },
                    {
                      onSuccess: () => {
                        toast.success(
                          `Moved to ${fmtDateTime(start)}. The patient has been told on WhatsApp.`,
                        )
                        onOpenChange(false)
                        onDone?.()
                      },
                      onError: toastError,
                    },
                  )
                }
              >
                Move appointment
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
