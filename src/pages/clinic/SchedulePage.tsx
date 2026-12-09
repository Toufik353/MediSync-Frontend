import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { CalendarOff, Trash2 } from 'lucide-react'
import type { AppointmentWithRefs } from '@/shared/api/types'
import { useAddLeave, useDeleteLeave, useDoctors, useSchedule } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { useCan } from '@/shared/hooks/useCan'
import { clinicDay, fmtDate, fmtDateTime } from '@/shared/lib/utils'
import { useStaffSession } from '@/shared/stores/session'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  NativeSelect,
} from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'
import { EmptyState, ErrorState, PageHeader } from '@/shared/ui/domain'
import { usePageTitle } from '@/features/auth/session'
import { WeeklyScheduleEditor } from '@/features/schedule/WeeklyScheduleEditor'
import { DatePicker } from '@/shared/ui/DateTimePicker'

/** FE-008: weekly hours per doctor, plus leave with a preview of the appointments it affects. */
export function SchedulePage() {
  usePageTitle('Schedule')
  const can = useCan()
  const me = useStaffSession((s) => s.user)
  const { doctorId } = useParams()
  const nav = useNavigate()
  const doctors = useDoctors()
  const active = doctorId ?? me?.doctorId ?? doctors.data?.find((d) => d.active)?.id
  const canManage = can('schedule.manage') || (!!me?.doctorId && me.doctorId === active)
  if (doctors.error) return <ErrorState message="Could not load doctors." onRetry={() => doctors.refetch()} />
  return (
    <div className="grid gap-4">
      <PageHeader
        title="Schedule"
        description="Set weekly hours. Patients can only book inside these hours."
        actions={
          <NativeSelect
            className="w-56"
            value={active ?? ''}
            onChange={(e) => nav(`/clinic/schedule/${e.target.value}`)}
            aria-label="Doctor"
          >
            {doctors.data
              ?.filter((d) => d.active)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
          </NativeSelect>
        }
      />
      {!active ? (
        <EmptyState title="No doctors yet" description="Add a doctor in Staff first." />
      ) : !canManage ? (
        <ErrorState message="You don't have permission to change this schedule." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <Card>
            <CardContent className="pt-5">
              <WeeklyScheduleEditor
                key={active}
                doctorId={active}
                onSaved={() => toast.success('Schedule saved')}
              />
            </CardContent>
          </Card>
          <Leaves doctorId={active} />
        </div>
      )}
    </div>
  )
}

function Leaves({ doctorId }: { doctorId: string }) {
  const q = useSchedule(doctorId)
  const add = useAddLeave(doctorId)
  const del = useDeleteLeave(doctorId)
  const [open, setOpen] = useState(false)
  const [from, setFrom] = useState(clinicDay())
  const [to, setTo] = useState(clinicDay())
  const [reason, setReason] = useState('')
  const [affected, setAffected] = useState<AppointmentWithRefs[] | null>(null)

  const preview = () =>
    add.mutate(
      { from, to, reason, preview: true },
      { onSuccess: (r) => setAffected(r.affected), onError: toastError },
    )
  const save = () =>
    add.mutate(
      { from, to, reason },
      {
        onSuccess: (r) => {
          toast.success(
            r.affected.length
              ? `Leave added. ${r.affected.length} appointment(s) need rescheduling in the calendar.`
              : 'Leave added',
          )
          setOpen(false)
          setAffected(null)
          setReason('')
        },
        onError: toastError,
      },
    )
  const leaves = (q.data?.leaves ?? []).filter((l) => l.to >= clinicDay())
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Leave</CardTitle>
        <Button size="sm" variant="outline" onClick={() => (setOpen(true), setAffected(null))}>
          <CalendarOff /> Add leave
        </Button>
      </CardHeader>
      <CardContent className="grid gap-2">
        {leaves.length === 0 && <p className="text-sm text-muted-foreground">No upcoming leave.</p>}
        {leaves.map((l) => (
          <div key={l.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
            <span>
              {fmtDate(l.from)}
              {l.to !== l.from && ` – ${fmtDate(l.to)}`}
              {l.reason && <span className="text-muted-foreground"> · {l.reason}</span>}
            </span>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Remove leave"
              onClick={() => del.mutate(l.id, { onError: toastError })}
            >
              <Trash2 />
            </Button>
          </div>
        ))}
      </CardContent>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Add leave" description="No new bookings will be possible on these days.">
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="From">
                <DatePicker
                  value={from}
                  min={clinicDay()}
                  aria-label="Leave from"
                  onChange={(d) => (setFrom(d), setAffected(null), d > to && setTo(d))}
                />
              </Field>
              <Field label="To">
                <DatePicker
                  value={to}
                  min={from}
                  aria-label="Leave to"
                  onChange={(d) => (setTo(d), setAffected(null))}
                />
              </Field>
            </div>
            <Field label="Reason (optional, internal)">
              <Input value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            {affected === null ? (
              <Button onClick={preview} loading={add.isPending}>
                Check affected appointments
              </Button>
            ) : (
              <>
                {affected.length ? (
                  <div className="grid gap-1 rounded-lg bg-warning-soft p-3 text-sm">
                    <b>{affected.length} booked appointment(s) fall on these days:</b>
                    {affected.map((a) => (
                      <span key={a.id}>
                        {fmtDateTime(a.start)} · {a.patient.name}
                      </span>
                    ))}
                    <span className="text-muted-foreground">
                      They stay booked. Reschedule or cancel them from the calendar after saving.
                    </span>
                  </div>
                ) : (
                  <p className="text-sm text-success">No appointments are affected.</p>
                )}
                <Button onClick={save} loading={add.isPending}>
                  Save leave
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
