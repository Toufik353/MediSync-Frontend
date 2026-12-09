import { Eye, Pill } from 'lucide-react'
import { usePatientRx } from '@/shared/api/queries'
import { fmtDate } from '@/shared/lib/utils'
import { Badge, Button, Card, Skeleton } from '@/shared/ui/primitives'
import { EmptyState } from '@/shared/ui/domain'

export function PatientRxTab({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  const q = usePatientRx(id)
  if (q.isLoading) return <Skeleton className="h-48" />
  const list = (q.data ?? []).filter((r) => r.status !== 'draft')
  if (!list.length) return <EmptyState title="No prescriptions yet" />
  return (
    <div className="grid gap-2">
      {list.map((r) => (
        <Card key={r.id} className="flex items-center gap-3 p-3">
          <Pill className="size-5 text-primary" />
          <div className="flex-1 text-sm">
            <div className="font-medium">
              {fmtDate(r.finalisedAt ?? r.createdAt)} · v{r.version}{' '}
              {r.status === 'superseded' && <Badge variant="outline">Superseded</Badge>}
            </div>
            <div className="truncate text-muted-foreground">{r.items.map((i) => i.medicine).join(', ')}</div>
          </div>
          <Button size="sm" variant="outline" onClick={() => onOpen(r.id)}>
            <Eye /> View
          </Button>
        </Card>
      ))}
    </div>
  )
}
