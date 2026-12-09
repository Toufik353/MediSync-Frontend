import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { AppointmentWithRefs } from '@/shared/api/types'
import { useAppointmentAction, useSlots } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { clinicDay, fmtDateTime } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'
import { DayStrip, SlotGrid } from '@/shared/ui/domain'
import { NextFreeButton, nextDays, useDayNotes } from '@/features/schedule/dayPicking'
import { ArrowRight } from 'lucide-react'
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
  const notes = useDayNotes(appt?.doctor.id)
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
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">New date</span>
                <DatePicker
                  value={day}
                  min={clinicDay()}
                  onChange={(d) => (setDay(d), setStart(null))}
                  aria-label="Pick another date"
                  className="h-8 w-auto text-xs"
                />
              </div>
              <DayStrip
                days={nextDays(14)}
                value={day}
                onChange={(d) => (setDay(d), setStart(null))}
                note={notes}
              />
            </div>
            <SlotGrid
              slots={slots.data?.filter((s) => s.start !== appt.start)}
              loading={slots.isLoading}
              value={start}
              onChange={setStart}
              emptyAction={
                <NextFreeButton
                  doctorId={appt.doctor.id}
                  from={day}
                  type={appt.type}
                  onFound={(d, st) => (setDay(d), setStart(st))}
                />
              }
            />
            {start && (
              <div className="flex items-center gap-2 rounded-lg bg-primary-soft px-3 py-2 text-sm text-primary">
                <ArrowRight className="size-4" />
                <span>
                  <span className="text-muted-foreground line-through">{fmtDateTime(appt.start)}</span>{' '}
                  <b>{fmtDateTime(start)}</b>
                </span>
              </div>
            )}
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
