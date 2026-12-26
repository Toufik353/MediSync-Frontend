import { useInfiniteQuery } from '@tanstack/react-query'
import { ShieldAlert } from 'lucide-react'
import { api, friendlyMessage } from '@/shared/api/client'
import { fmtDateTime } from '@/shared/lib/utils'
import { Badge, Button, Card, Skeleton } from '@/shared/ui/primitives'
import { EmptyState, ErrorState } from '@/shared/ui/domain'

export interface AuditLogEntry {
  id: string
  clinicId: string | null
  userId: string | null
  actorPhone: string | null
  actorRole: string | null
  action: string
  entity: string
  entityId: string | null
  patientId: string | null
  ip: string | null
  requestId: string | null
  createdAt: string
}

interface AuditLogPage {
  items: AuditLogEntry[]
  nextCursor: string | null
}

function actionVariant(action: string): 'info' | 'success' | 'warning' | 'danger' | 'muted' {
  if (action.includes('create')) return 'success'
  if (action.includes('update') || action.includes('export')) return 'warning'
  if (action.includes('refund') || action.includes('delete')) return 'danger'
  if (action.includes('view') || action.includes('login')) return 'info'
  return 'muted'
}

/** Admin-only append-only audit log view for a patient record (BE-009). */
export function PatientAuditTab({ id }: { id: string }) {
  const q = useInfiniteQuery({
    queryKey: ['auditLogs', 'patient', id],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      api<AuditLogPage>(`/audit-logs/patients/${id}`, {
        query: { limit: 25, cursor: pageParam },
      }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })

  if (q.isLoading) return <Skeleton className="h-40" />
  if (q.error) return <ErrorState message={friendlyMessage(q.error)} onRetry={() => q.refetch()} />

  const items = q.data?.pages.flatMap((p) => p.items) ?? []
  if (items.length === 0) {
    return (
      <Card className="p-6">
        <EmptyState
          icon={<ShieldAlert />}
          title="No audit events yet"
          description="Views, updates, exports, and patient logins for this record will appear here."
        />
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-muted/50 text-xs font-medium text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5">Time</th>
              <th className="px-4 py-2.5">Action</th>
              <th className="px-4 py-2.5">Entity</th>
              <th className="px-4 py-2.5">Actor</th>
              <th className="px-4 py-2.5">IP</th>
              <th className="px-4 py-2.5">Request ID</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {items.map((row) => (
              <tr key={row.id} className="hover:bg-muted/30">
                <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                  {fmtDateTime(row.createdAt)}
                </td>
                <td className="px-4 py-2.5">
                  <Badge variant={actionVariant(row.action)}>{row.action}</Badge>
                </td>
                <td className="px-4 py-2.5">
                  <span className="capitalize">{row.entity}</span>
                  {row.entityId && (
                    <span className="ml-1 font-mono text-xs text-muted-foreground">
                      ({row.entityId})
                    </span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <span>{row.actorPhone ?? row.userId ?? 'System'}</span>
                  {row.actorRole && (
                    <span className="ml-1.5 text-xs capitalize text-muted-foreground">
                      {row.actorRole}
                    </span>
                  )}
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                  {row.ip ?? '—'}
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                  {row.requestId ?? '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {q.hasNextPage && (
        <div className="border-t p-3 text-center">
          <Button
            size="sm"
            variant="outline"
            loading={q.isFetchingNextPage}
            onClick={() => q.fetchNextPage()}
          >
            Load more
          </Button>
        </div>
      )}
    </Card>
  )
}
