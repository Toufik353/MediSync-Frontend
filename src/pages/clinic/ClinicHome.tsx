import { Link, useNavigate } from 'react-router'
import { CalendarCheck2, CheckCircle2, Clock, Stethoscope, UserX, Video, ArrowRight } from 'lucide-react'
import { useAppointments } from '@/shared/api/queries'
import { useCan } from '@/shared/hooks/useCan'
import { clinicDay, fmtTime } from '@/shared/lib/utils'
import { usePrefs } from '@/shared/stores/prefs'
import { useStaffSession } from '@/shared/stores/session'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/primitives'
import {
  EmptyState,
  ErrorState,
  PageHeader,
  PageSkeleton,
  PatientBadge,
  StatCard,
  StatusPill,
  TypeIcon,
} from '@/shared/ui/domain'
import { usePageTitle } from '@/features/auth/session'

export function ClinicHome() {
  usePageTitle('Today')
  const user = useStaffSession((s) => s.user)!
  const can = useCan()
  const nav = useNavigate()
  const doctorId = usePrefs((s) => s.activeDoctorId)
  const today = clinicDay()
  const q = useAppointments(today, today, doctorId)
  if (q.isLoading) return <PageSkeleton />
  if (q.error)
    return <ErrorState message="Could not load today’s appointments." onRetry={() => q.refetch()} />
  const list = q.data ?? []
  const waiting = list.filter((a) => a.status === 'checked_in')
  const inConsult = list.filter((a) => a.status === 'in_consultation')
  const upcoming = list.filter((a) => a.status === 'booked')
  const done = list.filter((a) => a.status === 'completed')
  const isDoctor = can('visit.write')
  const greet =
    new Date().getHours() < 12
      ? 'Good morning'
      : new Date().getHours() < 17
        ? 'Good afternoon'
        : 'Good evening'

  return (
    <div className="grid gap-5">
      <PageHeader
        title={`${greet}, ${user.name.split(' ').slice(0, 2).join(' ')}`}
        description={new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: 'Asia/Kolkata' }).format(
          new Date(),
        )}
        actions={
          can('queue.manage') && (
            <Button asChild>
              <Link to="/clinic/reception">
                Open reception desk <ArrowRight />
              </Link>
            </Button>
          )
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Waiting" value={waiting.length} icon={<Clock />} tone="warning" hint="Checked in" />
        <StatCard label="In consultation" value={inConsult.length} icon={<Stethoscope />} />
        <StatCard
          label="Upcoming"
          value={upcoming.length}
          icon={<CalendarCheck2 />}
          hint={`${upcoming.filter((a) => a.type === 'video').length} video`}
        />
        <StatCard
          label="Completed"
          value={done.length}
          icon={<CheckCircle2 />}
          tone="success"
          hint={`${list.filter((a) => a.status === 'no_show').length} no-show`}
        />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>{isDoctor ? 'Your queue' : 'Today’s appointments'}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          {!list.length && (
            <EmptyState
              title="No appointments today"
              description="Share your booking link or add a walk-in from the reception desk."
              icon={<UserX />}
            />
          )}
          {[...inConsult, ...waiting, ...upcoming, ...done].map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-md border p-3">
              <div className="w-16 text-sm font-medium tabular-nums">
                {a.token ? `#${a.token}` : fmtTime(a.start)}
              </div>
              <div className="min-w-48 flex-1">
                <PatientBadge
                  name={a.patient.name}
                  ageYears={a.patient.ageYears}
                  gender={a.patient.gender}
                  allergies={a.patient.allergies}
                />
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <TypeIcon type={a.type} /> {fmtTime(a.start)} · {a.doctor.name}
              </div>
              <StatusPill status={a.status} />
              {isDoctor && ['checked_in', 'in_consultation', 'booked'].includes(a.status) && (
                <div className="flex gap-2">
                  {a.type === 'video' ? (
                    <Button size="sm" onClick={() => nav(`/clinic/call/${a.id}`)}>
                      <Video /> {a.status === 'in_consultation' ? 'Rejoin call' : 'Start video'}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant={a.status === 'booked' ? 'outline' : 'default'}
                      onClick={() => nav(`/clinic/consult/${a.id}`)}
                    >
                      <Stethoscope /> {a.status === 'in_consultation' ? 'Continue' : 'Start consultation'}
                    </Button>
                  )}
                </div>
              )}
              {a.status === 'completed' && can('patient.read') && (
                <Button size="sm" variant="ghost" onClick={() => nav(`/clinic/patients/${a.patient.id}`)}>
                  View record
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
