import * as React from 'react'
import { CalendarX2, Check, Moon, Sun, Sunrise } from 'lucide-react'
import type { Slot } from '@/shared/api/types'
import { cn, fmtTime } from '@/shared/lib/utils'
import { Skeleton } from '../primitives'

function fmtHour(iso: string) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  }).format(new Date(iso))
}

export function SlotGrid({
  slots,
  value,
  onChange,
  loading,
  emptyAction,
}: {
  slots: Slot[] | undefined
  value?: string | null
  onChange: (start: string) => void
  loading?: boolean
  /** Shown when the day has no free time, e.g. a "next available day" button. */
  emptyAction?: React.ReactNode
}) {
  if (loading)
    return (
      <div className="grid gap-2" aria-busy="true">
        <Skeleton className="h-4 w-40" />
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      </div>
    )
  const open = slots?.filter((s) => s.available) ?? []
  if (!slots?.length || !open.length)
    return (
      <div className="grid justify-items-center gap-2 rounded-lg border border-dashed p-5 text-center">
        <span className="grid size-9 place-items-center rounded-full bg-muted text-muted-foreground">
          <CalendarX2 className="size-4" />
        </span>
        <p className="text-sm font-medium">
          {slots?.length ? 'Fully booked on this day' : 'No open times on this day'}
        </p>
        <p className="text-xs text-muted-foreground">
          {slots?.length ? 'Every slot is taken.' : 'The doctor is not available, or the day is over.'}
        </p>
        {emptyAction}
      </div>
    )
  const len = Math.round((new Date(slots[0]!.end).getTime() - new Date(slots[0]!.start).getTime()) / 60_000)
  const groups: [string, typeof Sunrise, Slot[]][] = [
    ['Morning', Sunrise, slots.filter((s) => Number(fmtHour(s.start)) < 12)],
    ['Afternoon', Sun, slots.filter((s) => Number(fmtHour(s.start)) >= 12 && Number(fmtHour(s.start)) < 17)],
    ['Evening', Moon, slots.filter((s) => Number(fmtHour(s.start)) >= 17)],
  ]
  return (
    <div className="grid gap-4" role="radiogroup" aria-label="Available time slots">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          <b className="font-semibold text-foreground">{open.length}</b> open{' '}
          {open.length === 1 ? 'time' : 'times'}
          {len > 0 && ` · ${len}-minute appointments`}
        </span>
        {open.length < slots.length && (
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded border border-dashed bg-muted" /> Booked
          </span>
        )}
      </div>
      {groups
        .filter(([, , l]) => l.length)
        .map(([label, Icon, list]) => {
          const free = list.filter((s) => s.available).length
          return (
            <div key={label}>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Icon className="size-3.5" />
                <span className="uppercase tracking-wide">{label}</span>
                <span className="font-normal">· {free ? `${free} open` : 'full'}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                {list.map((s) => {
                  const selected = value === s.start
                  return (
                    <button
                      key={s.start}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={`${fmtTime(s.start)}${s.available ? '' : ', booked'}`}
                      title={s.available ? undefined : 'Already booked'}
                      disabled={!s.available}
                      onClick={() => onChange(s.start)}
                      className={cn(
                        'relative inline-flex h-10 items-center justify-center gap-1 rounded-lg border text-sm font-medium tabular-nums transition-[color,background-color,border-color,box-shadow,scale] duration-150',
                        s.available
                          ? 'cursor-pointer bg-surface hover:border-primary hover:bg-primary-soft/50 hover:text-primary active:scale-[0.97]'
                          : 'cursor-not-allowed border-dashed bg-muted/50 text-muted-foreground/70',
                        selected &&
                          'border-primary bg-primary text-primary-foreground shadow-sm hover:bg-primary hover:text-primary-foreground',
                      )}
                    >
                      {selected && <Check className="size-3.5" />}
                      {fmtTime(s.start)}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
    </div>
  )
}
