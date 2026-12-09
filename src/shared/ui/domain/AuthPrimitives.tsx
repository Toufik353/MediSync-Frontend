import * as React from 'react'
import { cn } from '@/shared/lib/utils'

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
