import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Search, UserPlus } from 'lucide-react'
import type { Patient } from '@/shared/api/types'
import { useBookAppointment, useDoctors, usePatients, useSlots } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { clinicDay, cn, fmtDateTime, maskPhone } from '@/shared/lib/utils'
import { Button, Field, Input, NativeSelect } from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'
import { DayStrip, SlotGrid } from '@/shared/ui/domain'
import { NextFreeButton, nextDays, useDayNotes } from '@/features/schedule/dayPicking'
import { NewPatientDialog } from '@/features/patients/NewPatientDialog'
import { DatePicker } from '@/shared/ui/DateTimePicker'

/** Reception booking (FE-010): patient → doctor → type → slot. Pre-filled when opened from the calendar. */
export function BookAppointmentDialog({
  open,
  onOpenChange,
  initial,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  initial?: { doctorId?: string; day?: string; start?: string; patient?: Patient }
}) {
  const doctors = useDoctors()
  const book = useBookAppointment()
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [patient, setPatient] = useState<Patient | null>(null)
  const [doctorId, setDoctorId] = useState('')
  const [type, setType] = useState<'clinic' | 'video'>('clinic')
  const [day, setDay] = useState(clinicDay())
  const [start, setStart] = useState<string | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const notes = useDayNotes(doctorId || undefined)
  useEffect(() => {
    if (!open) return
    setPatient(initial?.patient ?? null)
    setQ('')
    setDoctorId(initial?.doctorId ?? '')
    setDay(initial?.day ?? clinicDay())
    setStart(initial?.start ?? null)
    setType('clinic')
  }, [open, initial])
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250)
    return () => clearTimeout(t)
  }, [q])
  useEffect(() => {
    if (!doctorId && doctors.data?.length) setDoctorId(doctors.data.find((d) => d.active)?.id ?? '')
  }, [doctors.data, doctorId])
  const patients = usePatients(debounced, 1, 6)
  const slots = useSlots(doctorId || undefined, day, type)

  const submit = () => {
    if (!patient || !start) return
    book.mutate(
      { doctorId, patientId: patient.id, start, type },
      {
        onSuccess: (a) => {
          toast.success(
            `Booked ${a.patient.name.split(' ')[0]} for ${fmtDateTime(a.start)}. Confirmation sent on WhatsApp.`,
          )
          onOpenChange(false)
        },
        onError: toastError,
      },
    )
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent title="Book appointment" wide>
          <div className="grid gap-4">
            <Field label="Patient">
              {patient ? (
                <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2 text-sm">
                  <span>
                    <b>{patient.name}</b> · {maskPhone(patient.phone)}
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => setPatient(null)}>
                    Change
                  </Button>
                </div>
              ) : (
                <div className="grid gap-1.5">
                  <div className="relative">
                    <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                    <Input
                      className="pl-8"
                      placeholder="Search by name or phone"
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      autoComplete="off"
                      autoFocus
                    />
                  </div>
                  <div className="grid max-h-44 overflow-y-auto rounded-md border">
                    {patients.data?.items.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="flex justify-between px-3 py-2 text-left text-sm hover:bg-muted"
                        onClick={() => setPatient(p)}
                      >
                        <span>{p.name}</span>
                        <span className="text-muted-foreground">{maskPhone(p.phone)}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      className="flex items-center gap-2 px-3 py-2 text-left text-sm text-primary hover:bg-muted"
                      onClick={() => setNewOpen(true)}
                    >
                      <UserPlus className="size-4" /> New patient
                    </button>
                  </div>
                </div>
              )}
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Doctor">
                <NativeSelect
                  value={doctorId}
                  onChange={(e) => (setDoctorId(e.target.value), setStart(null))}
                >
                  {doctors.data
                    ?.filter((d) => d.active)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                </NativeSelect>
              </Field>
              <Field label="Type">
                <div className="flex rounded-md border p-0.5">
                  {(['clinic', 'video'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => (setType(t), setStart(null))}
                      className={cn(
                        'flex-1 rounded px-2 py-1 text-sm',
                        type === t && 'bg-primary text-primary-foreground',
                      )}
                    >
                      {t === 'clinic' ? 'In clinic' : 'Video'}
                    </button>
                  ))}
                </div>
              </Field>
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">Date and time</span>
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
              slots={slots.data}
              loading={slots.isLoading}
              value={start}
              onChange={setStart}
              emptyAction={
                <NextFreeButton
                  doctorId={doctorId}
                  from={day}
                  type={type}
                  onFound={(d, st) => (setDay(d), setStart(st))}
                />
              }
            />
            <Button onClick={submit} disabled={!patient || !start} loading={book.isPending}>
              {start ? `Book ${fmtDateTime(start)}` : 'Choose a time'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <NewPatientDialog open={newOpen} onOpenChange={setNewOpen} onCreated={setPatient} />
    </>
  )
}
