import * as React from 'react'
import { AlertTriangle, Inbox, RefreshCw, Video, Building2 } from 'lucide-react'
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
}: {
  slots: Slot[] | undefined
  value?: string | null
  onChange: (start: string) => void
  loading?: boolean
}) {
  if (loading)
    return (
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-10" />
        ))}
      </div>
    )
  if (!slots?.length)
    return <EmptyState title="No slots on this day" description="Try another date." className="p-5" />
  const groups: [string, Slot[]][] = [
    ['Morning', slots.filter((s) => Number(fmtHour(s.start)) < 12)],
    ['Afternoon', slots.filter((s) => Number(fmtHour(s.start)) >= 12 && Number(fmtHour(s.start)) < 17)],
    ['Evening', slots.filter((s) => Number(fmtHour(s.start)) >= 17)],
  ]
  return (
    <div className="grid gap-3" role="radiogroup" aria-label="Available time slots">
      {groups
        .filter(([, l]) => l.length)
        .map(([label, list]) => (
          <div key={label}>
            <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {label}
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {list.map((s) => (
                <button
                  key={s.start}
                  type="button"
                  role="radio"
                  aria-checked={value === s.start}
                  disabled={!s.available}
                  onClick={() => onChange(s.start)}
                  className={cn(
                    'h-10 cursor-pointer rounded-md border text-sm font-medium tabular-nums transition-colors',
                    s.available
                      ? 'bg-surface hover:border-primary hover:text-primary'
                      : 'cursor-not-allowed bg-muted text-muted-foreground/60 line-through',
                    value === s.start &&
                      'border-primary bg-primary text-primary-foreground hover:text-primary-foreground',
                  )}
                >
                  {fmtTime(s.start)}
                </button>
              ))}
            </div>
          </div>
        ))}
    </div>
  )
}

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
