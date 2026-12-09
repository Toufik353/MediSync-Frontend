import { Building2, Video } from 'lucide-react'
import type { AppointmentStatus, AppointmentType } from '@/shared/api/types'
import { cn } from '@/shared/lib/utils'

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
