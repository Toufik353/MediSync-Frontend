import { useState } from 'react'
import { useNavigate } from 'react-router'
import {
  Banknote,
  CheckCircle2,
  Monitor,
  MoreHorizontal,
  Undo2,
  UserPlus,
  UserX,
  XCircle,
  Video,
  Stethoscope,
} from 'lucide-react'
import { toast } from 'sonner'
import type { AppointmentWithRefs } from '@/shared/api/types'
import { useAppointmentAction, useAppointments, useClinic, useCollectPayment } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { useCan } from '@/shared/hooks/useCan'
import { clinicDay, cn, fmtTime, formatMoney } from '@/shared/lib/utils'
import { usePrefs } from '@/shared/stores/prefs'
import { Badge, Button, NativeSelect } from '@/shared/ui/primitives'
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/overlays'
import {
  EmptyState,
  ErrorState,
  MaskedPhone,
  PageHeader,
  PageSkeleton,
  PatientBadge,
  StatusPill,
  TypeIcon,
} from '@/shared/ui/domain'
import { WalkInDialog } from '@/features/patients/WalkInDialog'
import { usePageTitle } from '@/features/auth/session'

/** FE-010: today's queue board, live over the realtime channel. */
export function ReceptionPage() {
  usePageTitle('Reception desk')
  const today = clinicDay()
  const doctorId = usePrefs((s) => s.activeDoctorId)
  const q = useAppointments(today, today, doctorId, 60_000)
  const clinic = useClinic()
  const [walkIn, setWalkIn] = useState(false)
  if (q.isLoading) return <PageSkeleton />
  if (q.error) return <ErrorState message="Could not load the queue." onRetry={() => q.refetch()} />
  const list = q.data ?? []
  const byToken = (a: AppointmentWithRefs, b: AppointmentWithRefs) =>
    (a.token ?? 999) - (b.token ?? 999) || a.start.localeCompare(b.start)
  const cols: { key: string; title: string; items: AppointmentWithRefs[]; tone: string }[] = [
    {
      key: 'waiting',
      title: 'Waiting',
      items: list.filter((a) => a.status === 'checked_in').sort(byToken),
      tone: 'border-t-[var(--color-status-checked-in)]',
    },
    {
      key: 'consult',
      title: 'In consultation',
      items: list.filter((a) => a.status === 'in_consultation'),
      tone: 'border-t-[var(--color-status-in-consultation)]',
    },
    {
      key: 'upcoming',
      title: 'Upcoming',
      items: list.filter((a) => a.status === 'booked'),
      tone: 'border-t-[var(--color-status-booked)]',
    },
    {
      key: 'done',
      title: 'Completed',
      items: list.filter((a) => ['completed', 'no_show', 'cancelled'].includes(a.status)).reverse(),
      tone: 'border-t-[var(--color-status-completed)]',
    },
  ]

  return (
    <div className="grid gap-4">
      <PageHeader
        title="Reception desk"
        description="Live queue for today. Updates arrive automatically from other screens."
        actions={
          <>
            {clinic.data?.settings.flags.tvMode && (
              <Button variant="outline" asChild>
                <a href="/clinic/reception/tv" target="_blank" rel="noreferrer">
                  <Monitor /> TV display
                </a>
              </Button>
            )}
            <Button onClick={() => setWalkIn(true)}>
              <UserPlus /> Walk-in
            </Button>
          </>
        }
      />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {cols.map((c) => (
          <section
            key={c.key}
            aria-label={c.title}
            className={cn('flex min-h-64 flex-col rounded-lg border border-t-4 bg-surface', c.tone)}
          >
            <header className="flex items-center justify-between border-b px-3 py-2">
              <h2 className="text-sm font-semibold">{c.title}</h2>
              <Badge variant="muted">{c.items.length}</Badge>
            </header>
            <div className="grid content-start gap-2 p-2" aria-live="polite">
              {!c.items.length && (
                <EmptyState
                  title={c.key === 'waiting' ? 'No one waiting' : 'Empty'}
                  className="border-0 p-4"
                />
              )}
              {c.items.map((a) => (
                <QueueCard key={a.id} a={a} />
              ))}
            </div>
          </section>
        ))}
      </div>
      <WalkInDialog open={walkIn} onOpenChange={setWalkIn} />
    </div>
  )
}

function QueueCard({ a }: { a: AppointmentWithRefs }) {
  const action = useAppointmentAction()
  const pay = useCollectPayment()
  const can = useCan()
  const nav = useNavigate()
  const [confirm, setConfirm] = useState<'no_show' | 'cancel' | null>(null)
  const [payOpen, setPayOpen] = useState(false)
  const [method, setMethod] = useState<'cash' | 'upi' | 'card'>('upi')
  const run = (act: 'check_in' | 'no_show' | 'cancel' | 'undo_check_in', msg: string) =>
    action.mutate(
      { id: a.id, action: act },
      { onSuccess: () => toast.success(msg), onError: toastError, onSettled: () => setConfirm(null) },
    )

  return (
    <div
      role="group"
      aria-label={a.patient.name}
      className="rounded-md border bg-background/40 p-2.5 text-sm animate-in"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {a.token ? (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary text-base font-bold text-white tabular-nums">
              {a.token}
            </span>
          ) : (
            <span className="w-12 shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
              {fmtTime(a.start)}
            </span>
          )}
          <PatientBadge
            name={a.patient.name}
            ageYears={a.patient.ageYears}
            gender={a.patient.gender}
            size="sm"
          />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="More actions">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {a.status === 'checked_in' && (
              <DropdownMenuItem onSelect={() => run('undo_check_in', 'Check-in undone')}>
                <Undo2 /> Undo check-in
              </DropdownMenuItem>
            )}
            {a.status === 'booked' && (
              <DropdownMenuItem onSelect={() => setConfirm('no_show')}>
                <UserX /> Mark no-show
              </DropdownMenuItem>
            )}
            {['booked', 'checked_in'].includes(a.status) && (
              <DropdownMenuItem onSelect={() => setConfirm('cancel')} className="text-danger">
                <XCircle /> Cancel appointment
              </DropdownMenuItem>
            )}
            {can('patient.read') && (
              <DropdownMenuItem onSelect={() => nav(`/clinic/patients/${a.patient.id}`)}>
                Open patient record
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <TypeIcon type={a.type} className="size-3.5" /> {fmtTime(a.start)}
        </span>
        <span>{a.doctor.name}</span>
        <MaskedPhone phone={a.patient.phone} reveal={can('patient.phone.full')} />
        {a.status === 'no_show' || a.status === 'cancelled' ? <StatusPill status={a.status} /> : null}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {a.status === 'booked' && a.type === 'clinic' && (
          <Button size="sm" onClick={() => run('check_in', `Checked in`)} loading={action.isPending}>
            <CheckCircle2 /> Check in
          </Button>
        )}
        {a.paymentStatus === 'unpaid' && !['cancelled', 'no_show'].includes(a.status) && (
          <Button size="sm" variant="outline" onClick={() => setPayOpen(true)}>
            <Banknote /> Collect {formatMoney(a.fee)}
          </Button>
        )}
        {a.paymentStatus === 'paid' && <Badge variant="success">Paid</Badge>}
        {a.paymentStatus.includes('refunded') && <Badge variant="warning">Refunded</Badge>}
        {can('visit.write') && ['checked_in', 'in_consultation'].includes(a.status) && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => nav(a.type === 'video' ? `/clinic/call/${a.id}` : `/clinic/consult/${a.id}`)}
          >
            {a.type === 'video' ? <Video /> : <Stethoscope />} Open
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm === 'cancel' ? 'Cancel this appointment?' : 'Mark as no-show?'}
        description={
          confirm === 'cancel'
            ? 'The patient gets a WhatsApp message. Refunds for online payments are issued from Payments.'
            : 'Use this when the patient did not arrive.'
        }
        confirmLabel={confirm === 'cancel' ? 'Cancel appointment' : 'Mark no-show'}
        loading={action.isPending}
        onConfirm={() =>
          confirm && run(confirm, confirm === 'cancel' ? 'Appointment cancelled' : 'Marked as no-show')
        }
      />
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent
          title={`Collect ${formatMoney(a.fee)}`}
          description={`${a.patient.name} · ${a.doctor.name}`}
        >
          <NativeSelect
            value={method}
            onChange={(e) => setMethod(e.target.value as typeof method)}
            aria-label="Payment method"
          >
            <option value="upi">UPI (QR at desk)</option>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
          </NativeSelect>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPayOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={pay.isPending}
              onClick={() =>
                pay.mutate(
                  { id: a.id, method },
                  {
                    onSuccess: () => {
                      toast.success('Payment recorded')
                      setPayOpen(false)
                    },
                    onError: toastError,
                  },
                )
              }
            >
              Mark paid
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
