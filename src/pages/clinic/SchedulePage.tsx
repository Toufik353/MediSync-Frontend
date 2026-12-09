import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Eye } from 'lucide-react'
import type { Doctor } from '@/shared/api/types'
import { useDoctors, useSchedule } from '@/shared/api/queries'
import { useCan } from '@/shared/hooks/useCan'
import { clinicDay, cn } from '@/shared/lib/utils'
import { useStaffSession } from '@/shared/stores/session'
import { usePrefs } from '@/shared/stores/prefs'
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from '@/shared/ui/primitives'
import { EmptyState, ErrorState, PageHeader } from '@/shared/ui/domain'
import { usePageTitle } from '@/features/auth/session'
import { WeeklyScheduleEditor } from '@/features/schedule/WeeklyScheduleEditor'
import { LeavePanel } from '@/features/schedule/LeavePanel'
import { fmtHours, leaveOn, weekStats } from '@/features/schedule/scheduleMath'

/** FE-008: weekly hours and time off, one doctor at a time. */
export function SchedulePage() {
  usePageTitle('Schedules')
  const can = useCan()
  const me = useStaffSession((s) => s.user)
  const { doctorId } = useParams()
  const nav = useNavigate()
  const doctors = useDoctors()
  const pref = usePrefs((s) => s.activeDoctorId)
  const setPref = usePrefs((s) => s.setActiveDoctor)
  const list = doctors.data?.filter((d) => d.active) ?? []
  const fromPref = pref !== 'all' && list.some((d) => d.id === pref) ? pref : undefined
  const active = doctorId ?? fromPref ?? me?.doctorId ?? list[0]?.id
  const doctor = list.find((d) => d.id === active)
  const canManage = can('schedule.manage') || (!!me?.doctorId && me.doctorId === active)
  // Keep the rest of the app (queue, calendar) on the doctor picked here.
  useEffect(() => {
    if (doctorId && doctorId !== pref) setPref(doctorId)
  }, [doctorId, pref, setPref])

  if (doctors.error) return <ErrorState message="Could not load doctors." onRetry={() => doctors.refetch()} />
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageHeader
        title="Schedules"
        description="Weekly hours and time off. Patients can only book inside these hours."
      />
      {doctors.isLoading ? (
        <Skeleton className="h-20" />
      ) : !doctor ? (
        <EmptyState title="No doctors yet" description="Add a doctor in Staff & doctors first." />
      ) : (
        <>
          {list.length > 1 && (
            <div
              role="tablist"
              aria-label="Doctor"
              className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]"
            >
              {list.map((d) => (
                <DoctorTab
                  key={d.id}
                  d={d}
                  selected={d.id === active}
                  onSelect={() => nav(`/clinic/schedule/${d.id}`)}
                />
              ))}
            </div>
          )}
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
            <Card>
              <CardHeader className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
                <span
                  className="size-3 shrink-0 rounded-full"
                  style={{ background: doctor.color }}
                  aria-hidden
                />
                <CardTitle className="mr-auto">Weekly hours · {doctor.name}</CardTitle>
                {!canManage && (
                  <Badge variant="muted">
                    <Eye className="size-3" /> View only
                  </Badge>
                )}
              </CardHeader>
              <CardContent>
                <WeeklyScheduleEditor key={doctor.id} doctorId={doctor.id} readOnly={!canManage} />
              </CardContent>
            </Card>
            <LeavePanel key={doctor.id} doctorId={doctor.id} canEdit={canManage} />
          </div>
        </>
      )}
    </div>
  )
}

function DoctorTab({ d, selected, onSelect }: { d: Doctor; selected: boolean; onSelect: () => void }) {
  const q = useSchedule(d.id)
  const stats = weekStats(q.data?.blocks ?? [])
  const away = leaveOn(q.data?.leaves ?? [], clinicDay())
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onSelect}
      className={cn(
        'flex min-w-52 shrink-0 cursor-pointer items-center gap-3 rounded-lg border bg-surface px-3 py-2.5 text-left transition-colors hover:border-primary/50',
        selected && 'border-primary bg-primary-soft/60 shadow-sm',
      )}
    >
      <span
        className="grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold text-white"
        style={{ background: d.color }}
        aria-hidden
      >
        {d.name
          .replace(/^Dr\.\s*/, '')
          .split(' ')
          .map((w) => w[0])
          .slice(0, 2)
          .join('')}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{d.name}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {d.specialty}
          {q.data && ` · ${fmtHours(stats.hours)} h/wk`}
        </span>
      </span>
      {away && (
        <Badge variant="danger" className="ml-auto">
          On leave
        </Badge>
      )}
    </button>
  )
}
