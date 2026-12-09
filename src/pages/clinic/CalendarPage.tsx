import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import FullCalendar from '@fullcalendar/react'
import timeGridPlugin from '@fullcalendar/timegrid'
import dayGridPlugin from '@fullcalendar/daygrid'
import interactionPlugin from '@fullcalendar/interaction'
import type { DatesSetArg, EventClickArg, DateSelectArg } from '@fullcalendar/core'
import { Plus, Video, Stethoscope } from 'lucide-react'
import { toast } from 'sonner'
import type { AppointmentWithRefs } from '@/shared/api/types'
import { useAppointmentAction, useDoctors, useAppointments } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { useCan } from '@/shared/hooks/useCan'
import { addDays, clinicDay, fmtDateTime, formatMoney } from '@/shared/lib/utils'
import { usePrefs } from '@/shared/stores/prefs'
import { Button, NativeSelect } from '@/shared/ui/primitives'
import { ConfirmDialog, Dialog, SheetContent } from '@/shared/ui/overlays'
import { AllergyBadges, MaskedPhone, PageHeader, STATUS_META, StatusPill } from '@/shared/ui/domain'
import { usePageTitle } from '@/features/auth/session'
import { BookAppointmentDialog } from '@/features/appointments/BookAppointmentDialog'

const IST_MS = 330 * 60_000
/** FullCalendar runs in UTC mode and we feed it clinic wall-clock times, so the grid is always in IST. */
const toWall = (iso: string) => new Date(new Date(iso).getTime() + IST_MS).toISOString().slice(0, 19)
const fromWall = (d: Date) => new Date(d.getTime() - IST_MS).toISOString()

/** FE-009: day/week calendar coloured by status; click an empty slot to book, an event for details. */
export function CalendarPage() {
  usePageTitle('Calendar')
  const can = useCan()
  const nav = useNavigate()
  const doctors = useDoctors()
  const { activeDoctorId, setActiveDoctor } = usePrefs()
  const [range, setRange] = useState({ from: clinicDay(), to: addDays(clinicDay(), 7) })
  const appts = useAppointments(range.from, range.to, activeDoctorId)
  const [book, setBook] = useState<{ open: boolean; initial?: { doctorId?: string; day?: string; start?: string } }>({ open: false })
  const [selected, setSelected] = useState<AppointmentWithRefs | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const action = useAppointmentAction()
  const cal = useRef<FullCalendar>(null)

  const events = useMemo(
    () =>
      (appts.data ?? []).map((a) => ({
        id: a.id,
        title: `${a.type === 'video' ? '🎥 ' : ''}${a.patient.name}`,
        start: toWall(a.start),
        end: toWall(a.end),
        backgroundColor: STATUS_META[a.status].bg,
        textColor: STATUS_META[a.status].color,
        borderColor: a.doctor.color,
        classNames: a.status === 'cancelled' || a.status === 'no_show' ? ['opacity-60', 'line-through'] : [],
        extendedProps: { a },
      })),
    [appts.data],
  )

  const onDates = (arg: DatesSetArg) => {
    const from = arg.startStr.slice(0, 10)
    const to = addDays(arg.endStr.slice(0, 10), -1)
    if (from !== range.from || to !== range.to) setRange({ from, to })
  }
  const onSelect = (arg: DateSelectArg) => {
    cal.current?.getApi().unselect()
    if (!can('appointment.manage')) return
    const start = fromWall(arg.start)
    if (new Date(start).getTime() < Date.now() - 5 * 60_000) return toast.info('That time has passed.')
    setBook({ open: true, initial: { doctorId: activeDoctorId !== 'all' ? activeDoctorId : undefined, day: clinicDay(start), start } })
  }
  const onClick = (arg: EventClickArg) => setSelected(arg.event.extendedProps.a as AppointmentWithRefs)

  const s = selected
  return (
    <div className="grid gap-3">
      <PageHeader
        title="Calendar"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <NativeSelect className="w-48" value={activeDoctorId} onChange={(e) => setActiveDoctor(e.target.value)} aria-label="Doctor">
              <option value="all">All doctors</option>
              {doctors.data?.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </NativeSelect>
            {can('appointment.manage') && (
              <Button onClick={() => setBook({ open: true, initial: { doctorId: activeDoctorId !== 'all' ? activeDoctorId : undefined } })}>
                <Plus /> Book
              </Button>
            )}
          </div>
        }
      />
      <div className="flex flex-wrap gap-3 text-xs">
        {Object.entries(STATUS_META).map(([k, m]) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: m.color }} /> {m.label}
          </span>
        ))}
      </div>
      <div className="rounded-xl border bg-surface p-2 shadow-sm">
        <FullCalendar
          ref={cal}
          plugins={[timeGridPlugin, dayGridPlugin, interactionPlugin]}
          timeZone="UTC"
          initialView={window.innerWidth < 768 ? 'timeGridDay' : 'timeGridWeek'}
          headerToolbar={{ left: 'prev,next today', center: 'title', right: 'timeGridDay,timeGridWeek,dayGridMonth' }}
          buttonText={{ today: 'Today', day: 'Day', week: 'Week', month: 'Month' }}
          now={toWall(new Date().toISOString())}
          nowIndicator
          slotMinTime="07:00:00"
          slotMaxTime="22:00:00"
          slotDuration="00:15:00"
          allDaySlot={false}
          height="auto"
          expandRows
          selectable
          selectMirror
          firstDay={1}
          events={events}
          datesSet={onDates}
          select={onSelect}
          eventClick={onClick}
        />
      </div>

      <BookAppointmentDialog open={book.open} onOpenChange={(o) => setBook((b) => ({ ...b, open: o }))} initial={book.initial} />

      <Dialog open={!!s} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent title="Appointment">
          {s && (
            <div className="grid gap-4">
              <div className="grid gap-1">
                <div className="flex items-center gap-2">
                  {s.type === 'video' ? <Video className="size-4" /> : <Stethoscope className="size-4" />}
                  <b>{fmtDateTime(s.start)}</b>
                  <StatusPill status={s.status} />
                </div>
                <div className="text-sm text-muted-foreground">
                  {s.doctor.name} · {s.type === 'video' ? 'Video' : 'In clinic'}
                  {s.token != null && ` · Token #${s.token}`}
                </div>
              </div>
              <div className="grid gap-1 rounded-lg border p-3">
                <button className="text-left font-medium hover:underline" onClick={() => nav(`/clinic/patients/${s.patient.id}`)}>
                  {s.patient.name}
                </button>
                <div className="text-sm text-muted-foreground">
                  {s.patient.ageYears ?? '–'}y · <MaskedPhone phone={s.patient.phone} reveal={can('patient.phone.full')} />
                </div>
                <AllergyBadges allergies={s.patient.allergies} />
              </div>
              <div className="text-sm">
                Fee {formatMoney(s.fee)} · Payment {s.paymentStatus.replace(/_/g, ' ')}
              </div>
              <div className="flex flex-wrap gap-2">
                {s.status === 'booked' && can('queue.manage') && (
                  <Button
                    onClick={() =>
                      action.mutate({ id: s.id, action: 'check_in' }, { onSuccess: () => (toast.success('Checked in'), setSelected(null)), onError: toastError })
                    }
                  >
                    Check in
                  </Button>
                )}
                {['checked_in', 'in_consultation', 'booked'].includes(s.status) && can('visit.write') && (
                  <Button variant="secondary" onClick={() => nav(s.type === 'video' ? `/clinic/call/${s.id}` : `/clinic/consult/${s.id}`)}>
                    {s.type === 'video' ? 'Start video call' : 'Start consultation'}
                  </Button>
                )}
                {s.status === 'booked' && can('appointment.manage') && (
                  <Button variant="outline" className="text-danger" onClick={() => setConfirmCancel(true)}>
                    Cancel
                  </Button>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Dialog>
      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this appointment?"
        description="The patient is told on WhatsApp. Any online payment is refunded according to your cancellation policy."
        confirmLabel="Cancel appointment"
        loading={action.isPending}
        onConfirm={() =>
          s &&
          action.mutate(
            { id: s.id, action: 'cancel' },
            {
              onSuccess: () => {
                toast.success('Appointment cancelled')
                setConfirmCancel(false)
                setSelected(null)
              },
              onError: toastError,
            },
          )
        }
      />
    </div>
  )
}
