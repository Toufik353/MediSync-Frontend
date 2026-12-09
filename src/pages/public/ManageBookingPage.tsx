import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, CheckCircle2, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { api, friendlyMessage, toastError } from '@/shared/api/client'
import type { AppointmentWithRefs, Slot } from '@/shared/api/types'
import { addDays, clinicDay, cn, fmtDate, fmtDateTime, formatMoney } from '@/shared/lib/utils'
import { usePatientSession } from '@/shared/stores/session'
import { Button, Card, Skeleton } from '@/shared/ui/primitives'
import { ConfirmDialog } from '@/shared/ui/overlays'
import { ErrorState, SlotGrid, StatusPill, PageSkeleton } from '@/shared/ui/domain'
import { PatientOtpLogin } from '@/features/portal/PatientOtpLogin'
import { usePageTitle, usePatientBootstrap } from '@/features/auth/session'

type ManageView = AppointmentWithRefs & {
  refund: { amount: number; percent: number; windowHours: number; hoursLeft: number }
  slug: string
}

/** FE-013: link from WhatsApp → OTP → reschedule or cancel (refund shown before confirming). */
export function ManageBookingPage() {
  usePageTitle('Manage appointment')
  const { slug = '', appointmentId = '' } = useParams()
  const boot = usePatientBootstrap()
  const token = usePatientSession((s) => s.accessToken)
  if (boot === 'loading') return <PageSkeleton />
  return (
    <div className="patient-ui min-h-screen bg-background p-3 pt-8">
      {!token ? (
        <PatientOtpLogin
          slug={slug}
          title="Manage your appointment"
          subtitle="Confirm your mobile number to continue."
        />
      ) : (
        <Manage id={appointmentId} />
      )}
    </div>
  )
}

function Manage({ id }: { id: string }) {
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['portal', 'appointment', id],
    queryFn: () => api<ManageView>(`/patient/appointments/${id}`, { auth: 'patient' }),
    retry: false,
  })
  const [mode, setMode] = useState<'view' | 'reschedule'>('view')
  const [day, setDay] = useState(clinicDay())
  const [slot, setSlot] = useState<string | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(clinicDay(), i)), [])
  const a = q.data
  const slots = useQuery({
    queryKey: ['portal', 'slots', a?.doctorId, day, a?.type],
    queryFn: () =>
      api<Slot[]>('/patient/slots', {
        auth: 'patient',
        query: { doctorId: a!.doctorId, day, type: a!.type },
      }),
    enabled: !!a && mode === 'reschedule',
  })

  if (q.isLoading) return <Skeleton className="mx-auto h-64 max-w-lg" />
  if (q.error || !a)
    return (
      <div className="mx-auto max-w-lg">
        <ErrorState message={friendlyMessage(q.error)} />
      </div>
    )

  if (result)
    return (
      <Card className="mx-auto grid max-w-lg gap-3 p-6 text-center">
        <CheckCircle2 className="mx-auto size-10 text-success" />
        <p className="font-medium">{result}</p>
        <Button asChild>
          <Link to="/me">Go to my appointments</Link>
        </Button>
      </Card>
    )

  const changeable = a.status === 'booked'
  return (
    <Card className="mx-auto grid max-w-lg gap-4 p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold">{a.doctor.name}</h1>
          <p className="text-sm text-muted-foreground">
            {fmtDateTime(a.start)} · {a.type === 'video' ? 'Video call' : 'At the clinic'}
          </p>
          <p className="text-sm text-muted-foreground">For {a.patient.name}</p>
        </div>
        <StatusPill status={a.status} />
      </div>

      {!changeable && (
        <p className="rounded-md bg-muted p-3 text-sm">
          This appointment can no longer be changed online. Please call the clinic.
        </p>
      )}

      {changeable && mode === 'view' && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setMode('reschedule')}>
            <CalendarClock /> Reschedule
          </Button>
          <Button variant="outline" size="lg" className="text-danger" onClick={() => setConfirmCancel(true)}>
            <XCircle /> Cancel
          </Button>
        </div>
      )}

      {mode === 'reschedule' && (
        <div className="grid gap-3">
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1">
            {days.map((d) => (
              <button
                key={d}
                onClick={() => (setDay(d), setSlot(null))}
                className={cn(
                  'flex min-w-16 cursor-pointer flex-col items-center rounded-lg border px-2 py-2',
                  day === d && 'border-primary bg-primary text-white',
                )}
              >
                <span className="text-xs">{fmtDate(`${d}T12:00:00+05:30`, { weekday: 'short' })}</span>
                <span className="text-lg font-semibold">
                  {fmtDate(`${d}T12:00:00+05:30`, { day: 'numeric' })}
                </span>
              </button>
            ))}
          </div>
          <SlotGrid slots={slots.data} loading={slots.isLoading} value={slot} onChange={setSlot} />
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setMode('view')}>
              Back
            </Button>
            <Button
              className="flex-1"
              disabled={!slot}
              loading={busy}
              onClick={async () => {
                setBusy(true)
                try {
                  await api(`/patient/appointments/${a.id}/reschedule`, {
                    method: 'POST',
                    body: { start: slot },
                    auth: 'patient',
                  })
                  qc.invalidateQueries({ queryKey: ['portal'] })
                  setResult(`Moved to ${fmtDateTime(slot!)}. A confirmation was sent on WhatsApp.`)
                } catch (e) {
                  toastError(e)
                  slots.refetch()
                } finally {
                  setBusy(false)
                }
              }}
            >
              Confirm new time
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this appointment?"
        confirmLabel="Yes, cancel"
        loading={busy}
        description={
          a.paymentStatus === 'paid'
            ? `You will get ${formatMoney(a.refund.amount)} back (${a.refund.percent}% refund). Cancellations less than ${a.refund.windowHours} hours before the appointment get a partial refund.`
            : 'Nothing was paid, so there is no refund.'
        }
        onConfirm={async () => {
          setBusy(true)
          try {
            const r = await api<{ refund: { amount: number } }>(`/patient/appointments/${a.id}/cancel`, {
              method: 'POST',
              auth: 'patient',
            })
            qc.invalidateQueries({ queryKey: ['portal'] })
            setConfirmCancel(false)
            setResult(
              `Cancelled. Refund of ${formatMoney(r.refund.amount)} reaches your account in 5–7 working days.`,
            )
            toast.success('Appointment cancelled')
          } catch (e) {
            toastError(e)
          } finally {
            setBusy(false)
          }
        }}
      />
    </Card>
  )
}
