import { useEffect, useRef } from 'react'
import { Video } from 'lucide-react'
import type { AppointmentWithRefs, Doctor, Leave, ScheduleBlock } from '@/shared/api/types'
import { fmtHHmm } from '@/shared/ui/DateTimePicker'
import { leaveOn, toMin } from '@/features/schedule/scheduleMath'
import { clinicDay, cn, fmtTime } from '@/shared/lib/utils'
import { STATUS_META } from '@/shared/ui/domain'

/**
 * FE-009: one column per doctor for a single day, built on our own grid
 * (FullCalendar's resource views are a paid plugin, so we don't use them).
 */
const START_H = 7
const END_H = 22
const PX_PER_MIN = 1.4

const minutesIntoDay = (iso: string) => {
  const [h, m] = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(new Date(iso))
    .split(':')
    .map(Number)
  return h * 60 + m - START_H * 60
}
const hourLabel = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? 'am' : 'pm'}`

export function DoctorColumnsDay({
  day,
  doctors,
  appointments,
  onPick,
  onEmpty,
  hours = {},
}: {
  day: string
  doctors: Pick<Doctor, 'id' | 'name' | 'specialty' | 'color'>[]
  appointments: AppointmentWithRefs[]
  onPick: (a: AppointmentWithRefs) => void
  /** Click on an empty spot: doctor and the clinic-local time (HH:mm) rounded down to 15 minutes. */
  onEmpty?: (doctorId: string, hhmm: string) => void
  /** Weekly hours and leave per doctor: time outside working hours is shaded, leave days are marked. */
  hours?: Record<string, { blocks: ScheduleBlock[]; leaves: Leave[] }>
}) {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay()
  const dayInfo = (id: string) => {
    const h = hours[id]
    if (!h) return null
    const blocks = h.blocks
      .filter((b) => b.weekday === weekday)
      .sort((a, b) => a.start.localeCompare(b.start))
    // Closed stretches between the grid's start and end, in grid minutes.
    const closed: [number, number][] = []
    let cursor = 0
    for (const b of blocks) {
      const s = toMin(b.start) - START_H * 60
      if (s > cursor) closed.push([cursor, s])
      cursor = Math.max(cursor, toMin(b.end) - START_H * 60)
    }
    if (cursor < (END_H - START_H) * 60) closed.push([cursor, (END_H - START_H) * 60])
    return { blocks, closed, leave: leaveOn(h.leaves, day) }
  }
  const scroller = useRef<HTMLDivElement>(null)
  const totalMin = (END_H - START_H) * 60
  const isToday = day === clinicDay()
  const nowMin = isToday ? minutesIntoDay(new Date().toISOString()) : -1

  useEffect(() => {
    // Open scrolled to the current time (or 9 am) instead of the top of the grid.
    const target = Math.max(0, (isToday ? nowMin - 60 : 120) * PX_PER_MIN)
    scroller.current?.scrollTo({ top: target })
  }, [day, isToday, nowMin])

  const clickEmpty = (doctorId: string, e: React.MouseEvent<HTMLDivElement>) => {
    if (!onEmpty || e.target !== e.currentTarget) return
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top
    const mins = Math.floor(y / PX_PER_MIN / 15) * 15 + START_H * 60
    onEmpty(
      doctorId,
      `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`,
    )
  }

  if (!doctors.length) return <p className="p-6 text-center text-sm text-muted-foreground">No doctors yet.</p>
  return (
    <div className="overflow-x-auto">
      <div className="min-w-fit" style={{ minWidth: 64 + doctors.length * 180 }}>
        <div
          className="sticky top-0 z-10 grid border-b bg-surface"
          style={{ gridTemplateColumns: `64px repeat(${doctors.length}, minmax(180px, 1fr))` }}
        >
          <div />
          {doctors.map((d) => (
            <div key={d.id} className="border-l px-2 py-2">
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                <span className="size-2.5 rounded-full" style={{ background: d.color }} aria-hidden />{' '}
                {d.name}
              </div>
              <div className="text-xs text-muted-foreground">
                {d.specialty} ·{' '}
                {appointments.filter((a) => a.doctor.id === d.id && a.status !== 'cancelled').length}{' '}
                appointments
              </div>
              <DayHours info={dayInfo(d.id)} />
            </div>
          ))}
        </div>
        <div ref={scroller} className="relative max-h-[70vh] overflow-y-auto">
          <div
            className="relative grid"
            style={{
              gridTemplateColumns: `64px repeat(${doctors.length}, minmax(180px, 1fr))`,
              height: totalMin * PX_PER_MIN,
            }}
          >
            <div className="relative">
              {Array.from({ length: END_H - START_H }, (_, i) => (
                <span
                  key={i}
                  className="absolute right-2 -translate-y-1/2 text-xs text-muted-foreground"
                  style={{ top: i * 60 * PX_PER_MIN }}
                >
                  {i ? hourLabel(START_H + i) : ''}
                </span>
              ))}
            </div>
            {doctors.map((d) => (
              <div
                key={d.id}
                role="list"
                aria-label={`${d.name}'s appointments`}
                className={cn('relative border-l', onEmpty && 'cursor-cell')}
                style={{
                  backgroundImage: `repeating-linear-gradient(to bottom, var(--color-border) 0 1px, transparent 1px ${60 * PX_PER_MIN}px)`,
                }}
                onClick={(e) => clickEmpty(d.id, e)}
              >
                {(() => {
                  const info = dayInfo(d.id)
                  if (!info) return null
                  return (
                    <>
                      {info.closed.map(([a, b]) => (
                        <div
                          key={a}
                          aria-hidden
                          className="pointer-events-none absolute inset-x-0 bg-[repeating-linear-gradient(135deg,var(--color-muted)_0_6px,transparent_6px_12px)] opacity-80"
                          style={{ top: a * PX_PER_MIN, height: (b - a) * PX_PER_MIN }}
                        />
                      ))}
                      {info.leave && (
                        <div className="pointer-events-none absolute inset-0 grid place-items-start justify-center bg-danger-soft/60 pt-24">
                          <span className="sticky top-4 rounded-full bg-surface px-3 py-1 text-xs font-medium text-danger shadow-sm">
                            On leave{info.leave.reason ? ` · ${info.leave.reason}` : ''}
                          </span>
                        </div>
                      )}
                    </>
                  )
                })()}
                {appointments
                  .filter((a) => a.doctor.id === d.id)
                  .map((a) => {
                    const top = minutesIntoDay(a.start) * PX_PER_MIN
                    const h = Math.max(
                      22,
                      ((new Date(a.end).getTime() - new Date(a.start).getTime()) / 60_000) * PX_PER_MIN - 2,
                    )
                    const m = STATUS_META[a.status]
                    return (
                      <button
                        key={a.id}
                        role="listitem"
                        onClick={() => onPick(a)}
                        className={cn(
                          'absolute inset-x-1 overflow-hidden rounded-md border-l-4 px-1.5 text-left text-xs shadow-xs transition hover:z-10 hover:shadow-md focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring',
                          (a.status === 'cancelled' || a.status === 'no_show') && 'line-through opacity-60',
                        )}
                        style={{ top, height: h, background: m.bg, borderColor: m.color, color: m.color }}
                        aria-label={`${fmtTime(a.start)} ${a.patient.name}, ${m.label}${a.type === 'video' ? ', video' : ''}`}
                      >
                        <span className="flex items-center gap-1 font-medium">
                          {a.type === 'video' && <Video className="size-3 shrink-0" />}
                          <span className="truncate">
                            {fmtTime(a.start)} {a.patient.name}
                          </span>
                        </span>
                      </button>
                    )
                  })}
              </div>
            ))}
            {isToday && nowMin >= 0 && nowMin <= totalMin && (
              <div
                className="pointer-events-none absolute right-0 left-16 border-t-2 border-danger"
                style={{ top: nowMin * PX_PER_MIN }}
                aria-hidden
              >
                <span className="absolute -top-1.5 -left-1.5 size-3 rounded-full bg-danger" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function DayHours({ info }: { info: { blocks: ScheduleBlock[]; leave?: Leave } | null }) {
  if (!info) return null
  const text = info.leave
    ? 'On leave'
    : info.blocks.length
      ? info.blocks.map((b) => `${fmtHHmm(b.start)} – ${fmtHHmm(b.end)}`).join(', ')
      : 'Not working'
  return (
    <div
      className={cn('truncate text-[11px]', info.leave ? 'font-medium text-danger' : 'text-muted-foreground')}
      title={text}
    >
      {text}
    </div>
  )
}
