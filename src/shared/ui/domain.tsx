import * as React from 'react'
import {
  AlertTriangle,
  Building2,
  CalendarX2,
  Check,
  Inbox,
  Moon,
  RefreshCw,
  Sun,
  Sunrise,
  Video,
} from 'lucide-react'
import type { AppointmentStatus, AppointmentType, Gender, Slot } from '@/shared/api/types'
import { cn, fmtTime, formatMoney, initials, maskPhone } from '@/shared/lib/utils'
import { Badge, Button, Card, Skeleton } from './primitives'

export const STATUS_META: Record<AppointmentStatus, { label: string; color: string; bg: string }> = {
  booked: { label: 'Booked', color: 'var(--color-status-booked)', bg: '#e8effd' },
  checked_in: { label: 'Waiting', color: 'var(--color-status-checked-in)', bg: '#fdf3e3' },
  in_consultation: { label: 'In consultation', color: 'var(--color-status-in-consultation)', bg: '#f1ebfe' },
  completed: { label: 'Completed', color: 'var(--color-status-completed)', bg: '#e8f6ec' },
  no_show: { label: 'No-show', color: 'var(--color-status-no-show)', bg: '#eef2f4' },
  cancelled: { label: 'Cancelled', color: 'var(--color-status-cancelled)', bg: '#fdecec' },
}

export function StatusPill({ status, className }: { status: AppointmentStatus; className?: string }) {
  const m = STATUS_META[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium',
        className,
      )}
      style={{ color: m.color, background: m.bg }}
    >
      <span className="size-1.5 rounded-full" style={{ background: m.color }} />
      {m.label}
    </span>
  )
}

export function TypeIcon({ type, className }: { type: AppointmentType; className?: string }) {
  return type === 'video' ? (
    <Video className={cn('size-4 text-info', className)} aria-label="Video consultation" />
  ) : (
    <Building2 className={cn('size-4 text-muted-foreground', className)} aria-label="In-clinic visit" />
  )
}

export function AllergyBadges({ allergies }: { allergies: string[] }) {
  if (!allergies.length) return null
  return (
    <>
      {allergies.map((a) => (
        <Badge key={a} variant="danger" title="Allergy">
          <AlertTriangle className="size-3" /> {a}
        </Badge>
      ))}
    </>
  )
}

const genderShort: Record<Gender, string> = { male: 'M', female: 'F', other: 'O' }

export function PatientBadge({
  name,
  ageYears,
  gender,
  allergies = [],
  size = 'md',
}: {
  name: string
  ageYears?: number | null
  gender: Gender
  allergies?: string[]
  size?: 'sm' | 'md' | 'lg'
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div
        className={cn(
          'flex shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary',
          size === 'lg' ? 'size-12 text-base' : size === 'sm' ? 'size-7 text-[11px]' : 'size-9 text-sm',
        )}
        aria-hidden
      >
        {initials(name)}
      </div>
      <div className="min-w-0">
        <div className={cn('flex items-center gap-1.5 truncate font-medium', size === 'lg' && 'text-lg')}>
          <span className="truncate">{name}</span>
          {allergies.length > 0 && (
            <span title={`Allergies: ${allergies.join(', ')}`}>
              <AlertTriangle className="size-3.5 text-danger" aria-label="Has allergies" />
            </span>
          )}
        </div>
        <div className="text-xs text-muted-foreground">
          {ageYears != null ? `${ageYears} y` : 'Age —'} · {genderShort[gender]}
        </div>
      </div>
    </div>
  )
}

export function MaskedPhone({ phone, reveal }: { phone: string; reveal: boolean }) {
  return (
    <span className="tabular-nums">{reveal ? phone : phone.includes('•') ? phone : maskPhone(phone)}</span>
  )
}

export function MoneyText({ paise, className }: { paise: number; className?: string }) {
  return <span className={cn('tabular-nums', className)}>{formatMoney(paise)}</span>
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
}: {
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
  icon?: React.ReactNode
  tone?: 'default' | 'success' | 'warning' | 'danger'
}) {
  const tones = {
    default: 'text-primary bg-primary-soft',
    success: 'text-success bg-success-soft',
    warning: 'text-warning bg-warning-soft',
    danger: 'text-danger bg-danger-soft',
  }
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-sm text-muted-foreground">{label}</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
          {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
        </div>
        {icon && <div className={cn('rounded-md p-2 [&_svg]:size-5', tones[tone])}>{icon}</div>}
      </div>
    </Card>
  )
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string
  description?: string
  action?: React.ReactNode
  icon?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-8 text-center',
        className,
      )}
    >
      <div className="rounded-full bg-muted p-3 text-muted-foreground [&_svg]:size-5">
        {icon ?? <Inbox />}
      </div>
      <div className="font-medium">{title}</div>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-2 rounded-lg border border-danger/30 bg-danger-soft p-6 text-center"
    >
      <AlertTriangle className="size-5 text-danger" />
      <p className="text-sm">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw /> Try again
        </Button>
      )}
    </div>
  )
}

export function PageSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="grid gap-3 p-1" role="status" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-56" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-11" />
      ))}
    </div>
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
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

export type DayNote = { label: string; tone: 'off' | 'leave' | 'info' }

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

const isClinicToday = (d: string) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date()) === d

function fmtHour(iso: string) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  }).format(new Date(iso))
}

/** Count down to an ISO time. Announces at sensible intervals for screen readers. */
export function Countdown({
  until,
  onExpire,
  className,
}: {
  until: string
  onExpire?: () => void
  className?: string
}) {
  const [left, setLeft] = React.useState(() => new Date(until).getTime() - Date.now())
  const fired = React.useRef(false)
  React.useEffect(() => {
    fired.current = false
    const t = setInterval(() => {
      const l = new Date(until).getTime() - Date.now()
      setLeft(l)
      if (l <= 0 && !fired.current) {
        fired.current = true
        onExpire?.()
      }
    }, 1000)
    return () => clearInterval(t)
  }, [until, onExpire])
  const s = Math.max(0, Math.floor(left / 1000))
  const mm = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  const announce =
    s % 60 === 0 || s === 30 ? `${Math.ceil(s / 60)} minutes left to complete booking` : undefined
  return (
    <span className={cn('tabular-nums', s < 60 && 'text-danger', className)}>
      {mm}:{ss}
      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </span>
  )
}

/** 6-digit code input (OTP / TOTP). */
export function CodeInput({
  value,
  onChange,
  autoFocus,
  id,
}: {
  value: string
  onChange: (v: string) => void
  autoFocus?: boolean
  id?: string
}) {
  return (
    <input
      id={id}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      autoFocus={autoFocus}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
      className="h-12 w-full rounded-md border bg-surface text-center font-mono text-2xl tracking-[0.5em] focus-visible:outline-2 focus-visible:outline-ring"
      aria-label="6-digit code"
      placeholder="••••••"
    />
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2 font-semibold', className)}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#0f766e" />
        <path d="M13 7h6v6h6v6h-6v6h-6v-6H7v-6h6z" fill="#fff" />
      </svg>
      <span>MediSync</span>
    </div>
  )
}
