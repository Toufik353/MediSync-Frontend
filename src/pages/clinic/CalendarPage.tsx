import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import FullCalendar from '@fullcalendar/react'
import timeGridPlugin from '@fullcalendar/timegrid'
import dayGridPlugin from '@fullcalendar/daygrid'
import interactionPlugin from '@fullcalendar/interaction'
import type { DatesSetArg, EventClickArg, DateSelectArg, EventDropArg } from '@fullcalendar/core'
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Columns3,
  CalendarDays,
  Plus,
  Video,
  Stethoscope,
} from 'lucide-react'
import { toast } from 'sonner'
import type { AppointmentWithRefs } from '@/shared/api/types'
import { useAppointmentAction, useDoctors, useAppointments, useSchedules } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { useCan } from '@/shared/hooks/useCan'
import { addDays, clinicDay, cn, fmtDateTime, formatMoney, istInstant } from '@/shared/lib/utils'
import { usePrefs } from '@/shared/stores/prefs'
import { Button, NativeSelect } from '@/shared/ui/primitives'
import { ConfirmDialog, Dialog, SheetContent } from '@/shared/ui/overlays'
import { AllergyBadges, MaskedPhone, PageHeader, STATUS_META, StatusPill } from '@/shared/ui/domain'
import { usePageTitle } from '@/features/auth/session'
import { BookAppointmentDialog } from '@/features/appointments/BookAppointmentDialog'
import { RescheduleDialog } from '@/features/appointments/RescheduleDialog'
import { DoctorColumnsDay } from '@/features/appointments/DoctorColumnsDay'
import { DatePicker } from '@/shared/ui/DateTimePicker'

const IST_MS = 330 * 60_000
/** FullCalendar runs in UTC mode and we feed it clinic wall-clock times, so the grid is always in IST. */
const toWall = (iso: string) => new Date(new Date(iso).getTime() + IST_MS).toISOString().slice(0, 19)
const fromWall = (d: Date) => new Date(d.getTime() - IST_MS).toISOString()

/** FE-009: day/week/month calendar or one column per doctor, coloured by status; click an empty slot to book, an event for details; drag a booked appointment to reschedule. */
export function CalendarPage() {
  usePageTitle('Calendar')
  const can = useCan()
  const nav = useNavigate()
  const doctors = useDoctors()
  const { activeDoctorId, setActiveDoctor } = usePrefs()
  const [range, setRange] = useState({ from: clinicDay(), to: addDays(clinicDay(), 7) })
  const appts = useAppointments(range.from, range.to, activeDoctorId)
  const [book, setBook] = useState<{
    open: boolean
    initial?: { doctorId?: string; day?: string; start?: string }
  }>({ open: false })
  const [selected, setSelected] = useState<AppointmentWithRefs | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const action = useAppointmentAction()
  const cal = useRef<FullCalendar>(null)
  const [mode, setMode] = useState<'calendar' | 'doctors'>('calendar')
  const [colDay, setColDay] = useState(clinicDay())
  const colAppts = useAppointments(colDay, colDay, 'all')
  const [moving, setMoving] = useState<AppointmentWithRefs | null>(null)
  const [drop, setDrop] = useState<{ a: AppointmentWithRefs; start: string; revert: () => void } | null>(null)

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
        // Only future, still-booked appointments can be dragged to a new time.
        editable:
          a.status === 'booked' && new Date(a.start).getTime() > Date.now() && can('appointment.manage'),
        extendedProps: { a },
      })),
    [appts.data, can],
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
    setBook({
      open: true,
      initial: {
        doctorId: activeDoctorId !== 'all' ? activeDoctorId : undefined,
        day: clinicDay(start),
        start,
      },
    })
  }
  const onClick = (arg: EventClickArg) =>
    arg.event.extendedProps.a && setSelected(arg.event.extendedProps.a as AppointmentWithRefs)
  const onDrop = (arg: EventDropArg) => {
    const start = fromWall(arg.event.start!)
    if (new Date(start).getTime() < Date.now()) {
      arg.revert()
      return toast.info('Pick a time in the future.')
    }
    setDrop({ a: arg.event.extendedProps.a as AppointmentWithRefs, start, revert: arg.revert })
  }
  const visibleDoctors = (doctors.data ?? []).filter(
    (d) => d.active && (activeDoctorId === 'all' || d.id === activeDoctorId),
  )
  const hours = useSchedules(visibleDoctors.map((d) => d.id))
  // Shade time outside working hours (any visible doctor), and mark leave when one doctor is shown.
  const businessHours = useMemo(
    () =>
      Object.values(hours).flatMap((h) =>
        h.blocks.map((b) => ({ daysOfWeek: [b.weekday], startTime: b.start, endTime: b.end })),
      ),
    [hours],
  )
  const leaveEvents = useMemo(
    () =>
      visibleDoctors.length === 1
        ? (hours[visibleDoctors[0]!.id]?.leaves ?? []).map((l) => ({
            id: `leave_${l.id}`,
            start: `${l.from}T00:00:00`,
            end: `${addDays(l.to, 1)}T00:00:00`,
            display: 'background',
            title: `On leave${l.reason ? ` · ${l.reason}` : ''}`,
            backgroundColor: 'var(--color-danger-soft)',
            classNames: ['ms-leave'],
          }))
        : [],
    [hours, visibleDoctors],
  )

  const s = selected
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <PageHeader
        title="Calendar"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <NativeSelect
              className="w-48"
              value={activeDoctorId}
              onChange={(e) => setActiveDoctor(e.target.value)}
              aria-label="Doctor"
            >
              <option value="all">All doctors</option>
              {doctors.data?.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </NativeSelect>
            {can('appointment.manage') && (
              <Button
                onClick={() =>
                  setBook({
                    open: true,
                    initial: { doctorId: activeDoctorId !== 'all' ? activeDoctorId : undefined },
                  })
                }
              >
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex rounded-lg border bg-surface p-0.5"
          role="tablist"
          aria-label="Calendar layout"
        >
          {(
            [
              ['calendar', 'Calendar', <CalendarDays key="i" />],
              ['doctors', 'By doctor', <Columns3 key="i" />],
            ] as const
          ).map(([k, l, icon]) => (
            <button
              key={k}
              role="tab"
              aria-selected={mode === k}
              onClick={() => setMode(k)}
              className={cn(
                'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors [&_svg]:size-4',
                mode === k
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {icon} {l}
            </button>
          ))}
        </div>
        {mode === 'doctors' && (
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Previous day"
              onClick={() => setColDay(addDays(colDay, -1))}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setColDay(clinicDay())}
              disabled={colDay === clinicDay()}
            >
              Today
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Next day"
              onClick={() => setColDay(addDays(colDay, 1))}
            >
              <ChevronRight />
            </Button>
            <DatePicker className="w-56" value={colDay} onChange={setColDay} aria-label="Day" />
          </div>
        )}
      </div>
      {mode === 'doctors' ? (
        <div className="rounded-xl border bg-surface shadow-sm">
          <DoctorColumnsDay
            day={colDay}
            doctors={visibleDoctors}
            appointments={colAppts.data ?? []}
            hours={hours}
            onPick={setSelected}
            onEmpty={
              can('appointment.manage')
                ? (doctorId, hhmm) => {
                    const start = istInstant(colDay, hhmm).toISOString()
                    if (new Date(start).getTime() < Date.now() - 5 * 60_000)
                      return toast.info('That time has passed.')
                    setBook({ open: true, initial: { doctorId, day: colDay, start } })
                  }
                : undefined
            }
          />
        </div>
      ) : (
        <div className="rounded-xl border bg-surface p-2 shadow-sm">
          <FullCalendar
            ref={cal}
            plugins={[timeGridPlugin, dayGridPlugin, interactionPlugin]}
            timeZone="UTC"
            initialView={window.innerWidth < 768 ? 'timeGridDay' : 'timeGridWeek'}
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: 'timeGridDay,timeGridWeek,dayGridMonth',
            }}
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
            events={[...events, ...leaveEvents]}
            businessHours={businessHours.length ? businessHours : false}
            datesSet={onDates}
            select={onSelect}
            eventClick={onClick}
            eventDrop={onDrop}
            eventDurationEditable={false}
          />
        </div>
      )}

      <BookAppointmentDialog
        open={book.open}
        onOpenChange={(o) => setBook((b) => ({ ...b, open: o }))}
        initial={book.initial}
      />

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
                <button
                  className="text-left font-medium hover:underline"
                  onClick={() => nav(`/clinic/patients/${s.patient.id}`)}
                >
                  {s.patient.name}
                </button>
                <div className="text-sm text-muted-foreground">
                  {s.patient.ageYears ?? '–'}y ·{' '}
                  <MaskedPhone phone={s.patient.phone} reveal={can('patient.phone.full')} />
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
                      action.mutate(
                        { id: s.id, action: 'check_in' },
                        {
                          onSuccess: () => (toast.success('Checked in'), setSelected(null)),
                          onError: toastError,
                        },
                      )
                    }
                  >
                    Check in
                  </Button>
                )}
                {['checked_in', 'in_consultation', 'booked'].includes(s.status) && can('visit.write') && (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      nav(s.type === 'video' ? `/clinic/call/${s.id}` : `/clinic/consult/${s.id}`)
                    }
                  >
                    {s.type === 'video' ? 'Start video call' : 'Start consultation'}
                  </Button>
                )}
                {s.status === 'booked' && can('appointment.manage') && (
                  <Button variant="outline" onClick={() => setMoving(s)}>
                    <CalendarClock /> Reschedule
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
      <RescheduleDialog
        appt={moving}
        onOpenChange={(o) => !o && setMoving(null)}
        onDone={() => setSelected(null)}
      />
      <ConfirmDialog
        open={!!drop}
        onOpenChange={(o) => {
          if (!o && drop) {
            drop.revert()
            setDrop(null)
          }
        }}
        tone="default"
        title="Move this appointment?"
        description={
          drop
            ? `${drop.a.patient.name}: ${fmtDateTime(drop.a.start)} → ${fmtDateTime(drop.start)}. The patient is told on WhatsApp.`
            : undefined
        }
        confirmLabel="Move appointment"
        loading={action.isPending}
        onConfirm={() =>
          drop &&
          action.mutate(
            { id: drop.a.id, action: 'reschedule', start: drop.start },
            {
              onSuccess: () => {
                toast.success('Appointment moved')
                setDrop(null)
              },
              onError: (e) => {
                drop.revert()
                setDrop(null)
                toastError(e)
              },
            },
          )
        }
      />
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
