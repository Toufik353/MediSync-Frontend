import { CalendarClock, FileText, Pill, Receipt, Stethoscope } from 'lucide-react'
import { useTimeline } from '@/shared/api/queries'
import { fmtDateTime } from '@/shared/lib/utils'
import { Skeleton } from '@/shared/ui/primitives'
import { EmptyState } from '@/shared/ui/domain'

const KIND_ICON = {
  visit: <Stethoscope />,
  prescription: <Pill />,
  report: <FileText />,
  appointment: <CalendarClock />,
  payment: <Receipt />,
}

export function PatientTimelineTab({ id, onRx }: { id: string; onRx: (id: string) => void }) {
  const q = useTimeline(id)
  if (q.isLoading) return <Skeleton className="h-48" />
  if (!q.data?.length)
    return (
      <EmptyState
        title="Nothing here yet"
        description="Visits, prescriptions and reports will appear here."
      />
    )
  return (
    <ol className="relative grid gap-3 border-l pl-5">
      {q.data.map((t) => (
        <li key={t.id} className="relative">
          <span className="absolute top-1 -left-[29px] flex size-6 items-center justify-center rounded-full border bg-surface text-muted-foreground [&_svg]:size-3.5">
            {KIND_ICON[t.kind]}
          </span>
          <div className="text-xs text-muted-foreground">{fmtDateTime(t.date)}</div>
          {t.kind === 'prescription' ? (
            <button className="text-left font-medium hover:underline" onClick={() => onRx(t.refId)}>
              {t.title}
            </button>
          ) : (
            <div className="font-medium">{t.title}</div>
          )}
          {t.subtitle && <div className="text-sm text-muted-foreground">{t.subtitle}</div>}
        </li>
      ))}
    </ol>
  )
}
