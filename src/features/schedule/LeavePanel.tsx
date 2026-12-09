import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { CalendarOff, ChevronLeft, ChevronRight, Plane, Trash2 } from 'lucide-react'
import type { AppointmentWithRefs, Leave } from '@/shared/api/types'
import { useAddLeave, useDeleteLeave, useSchedule } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { addDays, clinicDay, cn, fmtDate, fmtDateTime } from '@/shared/lib/utils'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Field, Input } from '@/shared/ui/primitives'
import { ConfirmDialog, Dialog, DialogContent } from '@/shared/ui/overlays'
import { DatePicker } from '@/shared/ui/DateTimePicker'
import { leaveDays, leaveOn } from './scheduleMath'

const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const monthLabel = (y: number, m: number) =>
  new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    Date.UTC(y, m, 1),
  )
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10)
const range = (l: Leave) =>
  l.to === l.from
    ? fmtDate(l.from)
    : `${fmtDate(l.from, { day: 'numeric', month: 'short' })} – ${fmtDate(l.to)}`

function relative(l: Leave, today: string) {
  if (l.from <= today && today <= l.to) return 'On leave now'
  const days = Math.round((Date.parse(l.from) - Date.parse(today)) / 86400_000)
  return days === 1 ? 'Tomorrow' : `In ${days} days`
}

/** Time off for one doctor: a month view with leave marked, upcoming and past leave, and adding leave. */
export function LeavePanel({ doctorId, canEdit }: { doctorId: string; canEdit: boolean }) {
  const q = useSchedule(doctorId)
  const del = useDeleteLeave(doctorId)
  const today = clinicDay()
  const [cursor, setCursor] = useState(() => ({
    y: Number(today.slice(0, 4)),
    m: Number(today.slice(5, 7)) - 1,
  }))
  const [addFor, setAddFor] = useState<string | null>(null)
  const [remove, setRemove] = useState<Leave | null>(null)
  const [showPast, setShowPast] = useState(false)
  const leaves = q.data?.leaves ?? []
  const workingDays = new Set((q.data?.blocks ?? []).map((b) => b.weekday))
  const upcoming = leaves.filter((l) => l.to >= today)
  const past = leaves.filter((l) => l.to < today).reverse()

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(cursor.y, cursor.m, 1))
    const lead = (first.getUTCDay() + 6) % 7
    const days = new Date(Date.UTC(cursor.y, cursor.m + 1, 0)).getUTCDate()
    return [
      ...Array.from({ length: lead }, () => null),
      ...Array.from({ length: days }, (_, i) => iso(cursor.y, cursor.m, i + 1)),
    ]
  }, [cursor])
  const move = (n: number) =>
    setCursor(({ y, m }) => ({ y: y + Math.floor((m + n) / 12), m: (((m + n) % 12) + 12) % 12 }))

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <div>
          <CardTitle>Time off</CardTitle>
          <p className="text-xs text-muted-foreground">No bookings are offered on leave days.</p>
        </div>
        {canEdit && (
          <Button size="sm" variant="outline" onClick={() => setAddFor(today)}>
            <CalendarOff /> Add leave
          </Button>
        )}
      </CardHeader>
      <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <div className="rounded-lg border p-3">
          <div className="mb-2 flex items-center justify-between">
            <Button size="icon-sm" variant="ghost" aria-label="Previous month" onClick={() => move(-1)}>
              <ChevronLeft />
            </Button>
            <span className="text-sm font-medium">{monthLabel(cursor.y, cursor.m)}</span>
            <Button size="icon-sm" variant="ghost" aria-label="Next month" onClick={() => move(1)}>
              <ChevronRight />
            </Button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted-foreground" aria-hidden>
            {WEEK.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((day, i) => {
              if (!day) return <span key={`e${i}`} />
              const leave = leaveOn(leaves, day)
              const wd = new Date(`${day}T00:00:00Z`).getUTCDay()
              const off = !workingDays.has(wd)
              const isPast = day < today
              const label = `${fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}${leave ? `, on leave${leave.reason ? ` (${leave.reason})` : ''}` : off ? ', not working' : ''}`
              return (
                <button
                  key={day}
                  type="button"
                  aria-label={label}
                  title={label}
                  disabled={!canEdit || isPast || !!leave}
                  onClick={() => setAddFor(day)}
                  className={cn(
                    'aspect-square rounded-md text-xs tabular-nums transition-colors',
                    'enabled:cursor-pointer enabled:hover:bg-muted',
                    off && !leave && 'text-muted-foreground/60',
                    isPast && !leave && 'text-muted-foreground/60',
                    leave && 'bg-danger-soft font-semibold text-danger',
                    leave && isPast && 'opacity-60',
                    day === today && 'ring-2 ring-primary ring-inset font-semibold',
                  )}
                >
                  {Number(day.slice(8))}
                </button>
              )
            })}
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-sm bg-danger-soft ring-1 ring-danger/40" /> Leave
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-sm ring-2 ring-primary" /> Today
            </span>
            <span>Faded: not a working day</span>
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Upcoming</h4>
          {!upcoming.length && (
            <p className="rounded-md border border-dashed p-3 text-center text-sm text-muted-foreground">
              No leave planned.
            </p>
          )}
          {upcoming.map((l) => (
            <LeaveRow
              key={l.id}
              l={l}
              tag={relative(l, today)}
              onRemove={canEdit ? () => setRemove(l) : undefined}
            />
          ))}
        </div>
        {past.length > 0 && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
            <button
              type="button"
              className="w-fit cursor-pointer text-xs font-medium text-primary hover:underline"
              onClick={() => setShowPast(!showPast)}
              aria-expanded={showPast}
            >
              {showPast ? 'Hide past leave' : `Show past leave (${past.length})`}
            </button>
            {showPast && past.map((l) => <LeaveRow key={l.id} l={l} muted />)}
          </div>
        )}
      </CardContent>

      <AddLeaveDialog doctorId={doctorId} day={addFor} onClose={() => setAddFor(null)} />
      <ConfirmDialog
        open={!!remove}
        onOpenChange={(o) => !o && setRemove(null)}
        title="Remove this leave?"
        description={remove ? `${range(remove)} will open for bookings again.` : undefined}
        confirmLabel="Remove leave"
        loading={del.isPending}
        onConfirm={() =>
          remove &&
          del.mutate(remove.id, {
            onSuccess: () => (toast.success('Leave removed'), setRemove(null)),
            onError: toastError,
          })
        }
      />
    </Card>
  )
}

function LeaveRow({
  l,
  tag,
  muted,
  onRemove,
}: {
  l: Leave
  tag?: string
  muted?: boolean
  onRemove?: () => void
}) {
  const n = leaveDays(l)
  return (
    <div className={cn('flex items-center gap-3 rounded-md border px-3 py-2', muted && 'bg-muted/30')}>
      <span
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-md',
          muted ? 'bg-muted text-muted-foreground' : 'bg-danger-soft text-danger',
        )}
      >
        <Plane className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{range(l)}</div>
        <div className="truncate text-xs text-muted-foreground">
          {n} {n === 1 ? 'day' : 'days'}
          {l.reason ? ` · ${l.reason}` : ''}
        </div>
      </div>
      {tag && <Badge variant={tag === 'On leave now' ? 'danger' : 'muted'}>{tag}</Badge>}
      {onRemove && (
        <Button size="icon-sm" variant="ghost" aria-label={`Remove leave ${range(l)}`} onClick={onRemove}>
          <Trash2 />
        </Button>
      )}
    </div>
  )
}

function AddLeaveDialog({
  doctorId,
  day,
  onClose,
}: {
  doctorId: string
  day: string | null
  onClose: () => void
}) {
  const add = useAddLeave(doctorId)
  const today = clinicDay()
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(today)
  const [reason, setReason] = useState('')
  const [affected, setAffected] = useState<AppointmentWithRefs[] | null>(null)
  const [openedFor, setOpenedFor] = useState<string | null>(null)
  if (day && day !== openedFor) {
    setOpenedFor(day)
    setFrom(day)
    setTo(day)
    setReason('')
    setAffected(null)
  }
  if (!day && openedFor) setOpenedFor(null)

  const quick: [string, string, string][] = [
    ['Today', today, today],
    ['Tomorrow', addDays(today, 1), addDays(today, 1)],
    ['Next 7 days', today, addDays(today, 6)],
  ]
  const preview = () =>
    add.mutate(
      { from, to, reason, preview: true },
      { onSuccess: (r) => setAffected(r.affected), onError: toastError },
    )
  const save = () =>
    add.mutate(
      { from, to, reason },
      {
        onSuccess: (r) => {
          toast.success(
            r.affected.length
              ? `Leave added. ${r.affected.length} appointment(s) need rescheduling in the calendar.`
              : 'Leave added',
          )
          onClose()
        },
        onError: toastError,
      },
    )
  const n = Math.round((Date.parse(to) - Date.parse(from)) / 86400_000) + 1

  return (
    <Dialog open={!!day} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title="Add leave"
        description="Patients can’t book on these days. Existing bookings stay until you move them."
      >
        <div className="grid gap-4">
          <div className="flex flex-wrap gap-1.5">
            {quick.map(([l, f, t]) => (
              <button
                key={l}
                type="button"
                onClick={() => (setFrom(f), setTo(t), setAffected(null))}
                className={cn(
                  'cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:border-primary hover:text-primary',
                  from === f && to === t && 'border-primary bg-primary-soft text-primary',
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="From">
              <DatePicker
                value={from}
                min={today}
                aria-label="Leave from"
                onChange={(d) => (setFrom(d), setAffected(null), d > to && setTo(d))}
              />
            </Field>
            <Field label="To">
              <DatePicker
                value={to}
                min={from}
                aria-label="Leave to"
                onChange={(d) => (setTo(d), setAffected(null))}
              />
            </Field>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">
            {n} {n === 1 ? 'day' : 'days'} off
          </p>
          <Field label="Reason (optional, only staff see this)">
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Conference, personal, travel…"
            />
          </Field>
          {affected === null ? (
            <Button onClick={preview} loading={add.isPending}>
              Check affected appointments
            </Button>
          ) : (
            <>
              {affected.length ? (
                <div className="grid gap-1 rounded-lg bg-warning-soft p-3 text-sm">
                  <b>
                    {affected.length} booked appointment{affected.length === 1 ? '' : 's'} on these days:
                  </b>
                  {affected.map((a) => (
                    <span key={a.id}>
                      {fmtDateTime(a.start)} · {a.patient.name}
                    </span>
                  ))}
                  <span className="text-muted-foreground">
                    They stay booked. Move or cancel them from the calendar after saving.
                  </span>
                </div>
              ) : (
                <p className="rounded-lg bg-success-soft p-3 text-sm text-success">
                  No booked appointments are affected.
                </p>
              )}
              <Button onClick={save} loading={add.isPending}>
                Save leave
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
