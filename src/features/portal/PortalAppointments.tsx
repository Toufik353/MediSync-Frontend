import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Video } from 'lucide-react'
import { friendlyMessage } from '@/shared/api/client'
import type { AppointmentWithRefs } from '@/shared/api/types'
import { fmtDateTime, fmtTime } from '@/shared/lib/utils'
import { Button, Card, Skeleton } from '@/shared/ui/primitives'
import { EmptyState, ErrorState, StatusPill, TypeIcon } from '@/shared/ui/domain'
import { portalQuery } from './api'

type PortalAppt = AppointmentWithRefs & { joinOpensAt: string }

export function PortalAppointments({ patientId, slug }: { patientId: string; slug: string }) {
  const q = useQuery({
    queryKey: ['portal', 'appointments'],
    queryFn: () => portalQuery<PortalAppt[]>('/patient/appointments'),
    refetchInterval: 30_000,
  })
  if (q.isLoading) return <Skeleton className="h-40" />
  if (q.error) return <ErrorState message={friendlyMessage(q.error)} onRetry={() => q.refetch()} />
  const mine = (q.data ?? []).filter((a) => a.patientId === patientId)
  const now = Date.now()
  const upcoming = mine
    .filter(
      (a) =>
        new Date(a.end).getTime() > now && ['booked', 'checked_in', 'in_consultation'].includes(a.status),
    )
    .reverse()
  const past = mine.filter((a) => !upcoming.includes(a))
  return (
    <div className="grid gap-4">
      <section className="grid gap-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Upcoming</h2>
        {upcoming.length === 0 && (
          <EmptyState
            title="No upcoming appointments"
            action={
              <Button asChild>
                <Link to={`/c/${slug}`}>Book an appointment</Link>
              </Button>
            }
          />
        )}
        {upcoming.map((a) => {
          const canJoin = a.type === 'video' && now >= new Date(a.joinOpensAt).getTime()
          return (
            <Card key={a.id} className="grid gap-3 p-4">
              <div className="flex items-start gap-3">
                <TypeIcon type={a.type} />
                <div className="flex-1">
                  <div className="font-medium">{fmtDateTime(a.start)}</div>
                  <div className="text-sm text-muted-foreground">
                    {a.doctor.name} · {a.doctor.specialty} ·{' '}
                    {a.type === 'video' ? 'Video consultation' : 'At the clinic'}
                  </div>
                  {a.token != null && <div className="mt-1 text-sm">Token #{a.token}</div>}
                </div>
                <StatusPill status={a.status} />
              </div>
              <div className="flex flex-wrap gap-2">
                {a.type === 'video' &&
                  (canJoin ? (
                    <Button asChild>
                      <Link to={`/call/${a.id}/check`}>
                        <Video /> Join call
                      </Link>
                    </Button>
                  ) : (
                    <Button disabled title="Opens 15 minutes before">
                      <Video /> Join opens at {fmtTime(a.joinOpensAt)}
                    </Button>
                  ))}
                {a.status === 'booked' && (
                  <Button variant="outline" asChild>
                    <Link to={`/c/${slug}/manage/${a.id}`}>Reschedule or cancel</Link>
                  </Button>
                )}
              </div>
            </Card>
          )
        })}
      </section>
      {past.length > 0 && (
        <section className="grid gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground">Past</h2>
          {past.map((a) => (
            <Card key={a.id} className="flex items-center gap-3 p-3 text-sm">
              <TypeIcon type={a.type} />
              <div className="flex-1">
                {fmtDateTime(a.start)} · {a.doctor.name}
              </div>
              <StatusPill status={a.status} />
            </Card>
          ))}
        </section>
      )}
    </div>
  )
}
