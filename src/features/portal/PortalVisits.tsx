import { useQuery } from '@tanstack/react-query'
import { Stethoscope } from 'lucide-react'
import { friendlyMessage } from '@/shared/api/client'
import { fmtDate } from '@/shared/lib/utils'
import { Card, Skeleton } from '@/shared/ui/primitives'
import { EmptyState, ErrorState } from '@/shared/ui/domain'
import { portalQuery } from './api'

type PortalVisit = {
  id: string
  date: string
  diagnosis: string[]
  complaints: string
  doctorName?: string
  followUpDate?: string | null
}

export function PortalVisits({ patientId }: { patientId: string }) {
  const q = useQuery({
    queryKey: ['portal', 'visits', patientId],
    queryFn: () => portalQuery<PortalVisit[]>('/patient/visits', { patientId }),
  })
  if (q.isLoading) return <Skeleton className="h-40" />
  if (q.error) return <ErrorState message={friendlyMessage(q.error)} onRetry={() => q.refetch()} />
  if (!q.data?.length) return <EmptyState title="No visits yet" />
  return (
    <ol className="grid gap-2">
      {q.data.map((v) => (
        <Card key={v.id} className="grid gap-1 p-4">
          <div className="flex items-center gap-2">
            <Stethoscope className="size-4 text-primary" />
            <b>{fmtDate(v.date)}</b>
            <span className="text-sm text-muted-foreground">· {v.doctorName}</span>
          </div>
          {v.diagnosis.length > 0 && <div className="text-sm">Diagnosis: {v.diagnosis.join(', ')}</div>}
          {v.complaints && <div className="text-sm text-muted-foreground">{v.complaints}</div>}
          {v.followUpDate && (
            <div className="text-sm font-medium text-primary">Follow-up on {fmtDate(v.followUpDate)}</div>
          )}
        </Card>
      ))}
    </ol>
  )
}
