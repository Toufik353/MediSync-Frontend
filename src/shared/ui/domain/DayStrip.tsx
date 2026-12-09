import * as React from 'react'
import { cn } from '@/shared/lib/utils'

export type DayNote = { label: string; tone: 'off' | 'leave' | 'info' }

const isClinicToday = (d: string) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date()) === d

/** A row of upcoming days to pick from, with "Today"/"Tomorrow", and off or leave days marked. */
export function DayStrip({
  days,
  value,
  onChange,
  note,
  label = 'Date',
  className,
}: {
  days: string[]
  value: string
  onChange: (day: string) => void
  note?: (day: string) => DayNote | undefined
  label?: string
  className?: string
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    ref.current
      ?.querySelector('[aria-checked="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [value])
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-IN', { ...o, timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`))
  const today = days[0]
  return (
    <div
      ref={ref}
      className={cn('-mx-1 flex gap-2 overflow-x-auto px-1 py-1', className)}
      role="radiogroup"
      aria-label={label}
    >
      {days.map((d, i) => {
        const n = note?.(d)
        const blocked = n?.tone === 'off' || n?.tone === 'leave'
        const selected = value === d
        const top =
          i === 0 && d === today && isClinicToday(d)
            ? 'Today'
            : i === 1 && isClinicToday(days[0]!)
              ? 'Tomorrow'
              : fmt(d, { weekday: 'short' })
        return (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}${n ? `, ${n.label}` : ''}`}
            onClick={() => onChange(d)}
            className={cn(
              'flex min-w-[4.5rem] shrink-0 cursor-pointer flex-col items-center rounded-xl border bg-surface px-2 py-2 transition-[color,background-color,border-color,box-shadow]',
              'hover:border-primary/60',
              blocked && !selected && 'border-dashed bg-muted/40 text-muted-foreground',
              selected && 'border-primary bg-primary text-primary-foreground shadow-sm hover:border-primary',
            )}
          >
            <span className="text-[11px] font-medium">{top}</span>
            <span className="text-lg leading-tight font-semibold tabular-nums">
              {fmt(d, { day: 'numeric' })}
            </span>
            <span
              className={cn('text-[11px]', n && !selected && n.tone === 'leave' && 'font-medium text-danger')}
            >
              {n ? n.label : fmt(d, { month: 'short' })}
            </span>
          </button>
        )
      })}
    </div>
  )
}
