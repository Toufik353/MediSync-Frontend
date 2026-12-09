import { useEffect, useMemo, useState } from 'react'
import { useDoctors } from '@/shared/api/queries'
import { Button } from '@/shared/ui/primitives'
import { WeeklyScheduleEditor } from '@/features/schedule/WeeklyScheduleEditor'

export function SchedulesStep({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const doctorsQuery = useDoctors()
  const doctors = useMemo(() => doctorsQuery.data ?? [], [doctorsQuery.data])
  const [active, setActive] = useState(doctors[0]?.id)
  useEffect(() => {
    if (!active && doctors[0]) setActive(doctors[0].id)
  }, [doctors, active])
  return (
    <div className="grid gap-4">
      <div>
        <h2 className="font-semibold">Weekly schedules</h2>
        <p className="text-sm text-muted-foreground">
          We filled in a typical week. Adjust the hours, then save each doctor.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {doctors.map((d) => (
          <Button
            key={d.id}
            variant={d.id === active ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActive(d.id)}
          >
            {d.name}
          </Button>
        ))}
      </div>
      {active && <WeeklyScheduleEditor key={active} doctorId={active} />}
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onNext}>Continue</Button>
      </div>
    </div>
  )
}
