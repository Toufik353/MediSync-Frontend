import { usePatientVisits } from '@/shared/api/queries'
import { fmtDate } from '@/shared/lib/utils'
import { Badge, Card, Skeleton } from '@/shared/ui/primitives'
import { EmptyState } from '@/shared/ui/domain'

export function PatientVisitsTab({ id }: { id: string }) {
  const q = usePatientVisits(id)
  if (q.isLoading) return <Skeleton className="h-48" />
  const list = (q.data ?? []).filter((v) => v.status === 'finalised')
  if (!list.length) return <EmptyState title="No visits yet" />
  return (
    <div className="grid gap-2">
      {list.map((v) => (
        <Card key={v.id} className="grid gap-1.5 p-4 text-sm">
          <div className="flex items-center gap-2">
            <b>{fmtDate(v.date)}</b>
            <span className="text-muted-foreground">· {v.doctorName}</span>
            {v.diagnosis.map((d) => (
              <Badge key={d} variant="outline">
                {d}
              </Badge>
            ))}
          </div>
          {v.complaints && (
            <p>
              <span className="text-muted-foreground">Complaints: </span>
              {v.complaints}
            </p>
          )}
          {v.examination && (
            <p>
              <span className="text-muted-foreground">Examination: </span>
              {v.examination}
            </p>
          )}
          {v.followUpDate && <p className="text-primary">Follow-up {fmtDate(v.followUpDate)}</p>}
        </Card>
      ))}
    </div>
  )
}
