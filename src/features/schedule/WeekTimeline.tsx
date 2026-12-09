import type { Leave, ScheduleBlock } from '@/shared/api/types'
import { cn } from '@/shared/lib/utils'
import { fmtHHmm } from '@/shared/ui/DateTimePicker'
import { DAYS, MODE_META, dayBlocks, fmtHours, toMin } from './scheduleMath'

const num = (t: string) => short(t).replace(/am|pm/, '')
const short = (t: string) => fmtHHmm(t).replace(':00', '').replace(' ', '')

/** A picture of the week: one bar per session, coloured by clinic / video / both, breaks left blank. */
export function WeekTimeline({
  blocks,
  errors = {},
  onPick,
  todayWeekday,
  leaveToday,
  className,
}: {
  blocks: ScheduleBlock[]
  errors?: Record<string, string>
  onPick?: (b: ScheduleBlock) => void
  todayWeekday?: number
  leaveToday?: Leave
  className?: string
}) {
  const starts = blocks.map((b) => toMin(b.start))
  const ends = blocks.map((b) => toMin(b.end))
  const from = Math.min(7 * 60, ...starts.map((m) => Math.floor(m / 120) * 120))
  const to = Math.max(21 * 60, ...ends.map((m) => Math.ceil(m / 120) * 120))
  const span = to - from
  const pct = (m: number) => `${((m - from) / span) * 100}%`
  const ticks: number[] = []
  for (let m = from; m <= to; m += 120) ticks.push(m)

  return (
    <div className={cn('grid gap-1.5', className)} role="group" aria-label="Weekly hours at a glance">
      <div className="grid grid-cols-[72px_1fr] items-end gap-3">
        <span />
        <div className="relative h-4 text-[11px] text-muted-foreground">
          {ticks.map((m, i) => (
            <span
              key={m}
              className={cn('absolute -translate-x-1/2 tabular-nums', i % 2 && 'max-sm:hidden')}
              style={{ left: pct(m) }}
            >
              {short(`${String(m / 60).padStart(2, '0')}:00`)}
            </span>
          ))}
        </div>
      </div>
      {DAYS.map(([wd, label]) => {
        const day = dayBlocks(blocks, wd)
        const mins = day.reduce((s, b) => s + Math.max(0, toMin(b.end) - toMin(b.start)), 0)
        const isToday = wd === todayWeekday
        return (
          <div key={wd} className="grid grid-cols-[72px_1fr] items-center gap-3">
            <div className="leading-tight">
              <div className={cn('text-sm font-medium', isToday && 'text-primary')}>
                {label}
                {isToday && <span className="ml-1 text-[10px] font-semibold uppercase">today</span>}
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums">
                {mins ? `${fmtHours(mins / 60)} h` : 'Off'}
              </div>
            </div>
            <div
              className={cn(
                'relative h-9 overflow-hidden rounded-md bg-muted/60',
                isToday && 'ring-1 ring-primary/30',
              )}
            >
              {ticks.map((m) => (
                <span key={m} className="absolute inset-y-0 w-px bg-border/70" style={{ left: pct(m) }} />
              ))}
              {!day.length && (
                <span className="absolute inset-0 flex items-center px-3 text-xs text-muted-foreground">
                  Day off
                </span>
              )}
              {day.map((b) => {
                const s = toMin(b.start)
                const e = Math.max(s, toMin(b.end))
                const width = ((e - s) / span) * 100
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onPick?.(b)}
                    tabIndex={onPick ? 0 : -1}
                    title={`${fmtHHmm(b.start)} – ${fmtHHmm(b.end)} · ${MODE_META[b.mode].label} · ${b.slotMinutes}-min slots`}
                    className={cn(
                      'absolute inset-y-1 flex items-center overflow-hidden rounded px-2 text-[11px] font-medium whitespace-nowrap shadow-xs transition-[filter]',
                      MODE_META[b.mode].bar,
                      onPick ? 'cursor-pointer hover:brightness-110' : 'cursor-default',
                      errors[b.id] && 'ring-2 ring-danger ring-offset-1',
                    )}
                    style={{ left: pct(s), width: `${width}%` }}
                  >
                    {width > 9 && (
                      <span className="truncate tabular-nums">
                        <span className="max-sm:hidden">
                          {short(b.start)} – {short(b.end)}
                        </span>
                        <span className="sm:hidden">
                          {num(b.start)}–{num(b.end)}
                        </span>
                      </span>
                    )}
                  </button>
                )
              })}
              {isToday && leaveToday && (
                <span className="absolute inset-0 flex items-center justify-center bg-danger-soft/85 text-xs font-medium text-danger">
                  On leave today
                </span>
              )}
            </div>
          </div>
        )
      })}
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 pl-[84px] text-xs text-muted-foreground">
        {(['both', 'clinic', 'video'] as const).map((m) => (
          <span key={m} className="inline-flex items-center gap-1.5">
            <span className={cn('size-3 rounded-sm', MODE_META[m].dot)} />
            {MODE_META[m].label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-muted ring-1 ring-border" /> Break / closed
        </span>
      </div>
    </div>
  )
}
