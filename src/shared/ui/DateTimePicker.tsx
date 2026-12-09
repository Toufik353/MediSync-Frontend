import * as React from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react'
import { addDays, clinicDay, cn } from '@/shared/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from './overlays'
import { NativeSelect } from './primitives'

/**
 * FE-002 DateTimePicker. Dates are clinic-local `YYYY-MM-DD` strings, times `HH:mm`,
 * so values never shift with the browser's timezone.
 */
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const pad = (n: number) => String(n).padStart(2, '0')
const monthOf = (day: string) => day.slice(0, 7)
const shiftMonth = (ym: string, n: number) => {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + n, 1))
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`
}
const label = (day: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...opts }).format(new Date(`${day}T00:00:00Z`))

export function formatDay(day: string) {
  return label(day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}

type DatePickerProps = {
  value: string
  onChange: (day: string) => void
  min?: string
  max?: string
  /** Return true to grey out a day (doctor on leave, clinic closed…). */
  isDisabled?: (day: string) => boolean
  id?: string
  className?: string
  placeholder?: string
  'aria-label'?: string
}

export function DatePicker({
  value,
  onChange,
  min,
  max,
  isDisabled,
  id,
  className,
  placeholder = 'Pick a date',
  ...rest
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)
  const [month, setMonth] = React.useState(monthOf(value || clinicDay()))
  const grid = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (open) setMonth(monthOf(value || clinicDay()))
  }, [open, value])

  const first = `${month}-01`
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7 // Monday-first
  const daysInMonth = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate()
  const today = clinicDay()
  const blocked = (d: string) => (min && d < min) || (max && d > max) || !!isDisabled?.(d)
  const focusDay = (d: string) =>
    requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>(`[data-day="${d}"]`)?.focus())

  const onKey = (e: React.KeyboardEvent, d: string) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = addDays(d, step)
    if (monthOf(next) !== month) setMonth(monthOf(next))
    focusDay(next)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          aria-label={rest['aria-label']}
          className={cn(
            'flex h-9 w-full items-center gap-2 rounded-md border bg-surface px-3 text-left text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring',
            !value && 'text-muted-foreground',
            className,
          )}
        >
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate">{value ? formatDay(value) : placeholder}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-72 p-3"
        align="start"
        onOpenAutoFocus={(e) => (e.preventDefault(), focusDay(value || today))}
      >
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            className="rounded p-1 hover:bg-muted"
            aria-label="Previous month"
            onClick={() => setMonth(shiftMonth(month, -1))}
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="text-sm font-semibold" aria-live="polite">
            {label(first, { month: 'long', year: 'numeric' })}
          </span>
          <button
            type="button"
            className="rounded p-1 hover:bg-muted"
            aria-label="Next month"
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground" aria-hidden>
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div ref={grid} role="grid" aria-label="Calendar" className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: lead }, (_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const d = `${month}-${pad(i + 1)}`
            const off = blocked(d)
            const sel = d === value
            return (
              <button
                key={d}
                type="button"
                data-day={d}
                role="gridcell"
                aria-selected={sel}
                aria-label={formatDay(d)}
                disabled={off}
                tabIndex={d === (value || today) ? 0 : -1}
                onKeyDown={(e) => onKey(e, d)}
                onClick={() => (onChange(d), setOpen(false))}
                className={cn(
                  'grid h-8 place-items-center rounded-md text-sm transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:text-muted-foreground/40 disabled:hover:bg-transparent',
                  d === today && 'font-semibold text-primary',
                  sel && 'bg-primary text-primary-foreground hover:bg-primary',
                )}
              >
                {i + 1}
              </button>
            )
          })}
        </div>
        <div className="mt-2 flex justify-between border-t pt-2">
          <button
            type="button"
            className="text-xs font-medium text-primary disabled:opacity-40"
            disabled={blocked(today)}
            onClick={() => (onChange(today), setOpen(false))}
          >
            Today
          </button>
          <button
            type="button"
            className="text-xs font-medium text-primary disabled:opacity-40"
            disabled={blocked(addDays(today, 1))}
            onClick={() => (onChange(addDays(today, 1)), setOpen(false))}
          >
            Tomorrow
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** Time options every `step` minutes between `from` and `to` (HH:mm). */
export function timeOptions(from = '07:00', to = '22:00', step = 15) {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
  const out: string[] = []
  for (let m = toMin(from); m <= toMin(to); m += step) out.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`)
  return out
}
export const fmtHHmm = (t: string) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' }).format(
    new Date(`2000-01-01T${t}:00Z`),
  )

export function TimePicker({
  value,
  onChange,
  from,
  to,
  step,
  className,
  ...rest
}: {
  value: string
  onChange: (t: string) => void
  from?: string
  to?: string
  step?: number
  className?: string
  'aria-label'?: string
}) {
  return (
    <div className={cn('relative', className)}>
      <Clock className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <NativeSelect
        className="pl-8"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={rest['aria-label'] ?? 'Time'}
      >
        {timeOptions(from, to, step).map((t) => (
          <option key={t} value={t}>
            {fmtHHmm(t)}
          </option>
        ))}
      </NativeSelect>
    </div>
  )
}

/** Date + time together, e.g. for a manual appointment time. */
export function DateTimePicker({
  date,
  time,
  onChange,
  min,
  ...rest
}: {
  date: string
  time: string
  onChange: (v: { date: string; time: string }) => void
  min?: string
  'aria-label'?: string
}) {
  return (
    <div
      className="grid grid-cols-[1fr_9rem] gap-2"
      role="group"
      aria-label={rest['aria-label'] ?? 'Date and time'}
    >
      <DatePicker value={date} min={min} onChange={(d) => onChange({ date: d, time })} aria-label="Date" />
      <TimePicker value={time} onChange={(t) => onChange({ date, time: t })} aria-label="Time" />
    </div>
  )
}
