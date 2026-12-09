import { useEffect, useMemo } from 'react'
import { useLocation } from 'react-router'
import { useDoctors } from '@/shared/api/queries'
import { usePrefs } from '@/shared/stores/prefs'
import { useStaffSession } from '@/shared/stores/session'
import { NativeSelect } from '@/shared/ui/primitives'

export function DoctorSwitcher() {
  const loc = useLocation()
  const doctors = useDoctors()
  const user = useStaffSession((s) => s.user)
  const active = usePrefs((s) => s.activeDoctorId)
  const set = usePrefs((s) => s.setActiveDoctor)
  useEffect(() => {
    // Doctors default to their own queue.
    if (user?.doctorId && active === 'all') set(user.doctorId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.doctorId])
  const list = useMemo(() => doctors.data?.filter((d) => d.active) ?? [], [doctors.data])
  useEffect(() => {
    // A doctor id from another clinic or a deactivated doctor would hide the whole queue.
    if (doctors.data && active !== 'all' && !list.some((d) => d.id === active))
      set(user?.doctorId && list.some((d) => d.id === user.doctorId) ? user.doctorId : 'all')
  }, [doctors.data, active, list, set, user?.doctorId])
  // The Schedules page has its own doctor picker; one is enough.
  if (list.length < 2 || loc.pathname.startsWith('/clinic/schedule')) return null
  return (
    <NativeSelect
      aria-label="Doctor queue"
      value={active}
      onChange={(e) => set(e.target.value)}
      className="hidden h-8 w-48 text-xs md:block"
    >
      <option value="all">All doctors</option>
      {list.map((d) => (
        <option key={d.id} value={d.id}>
          {d.name}
        </option>
      ))}
    </NativeSelect>
  )
}
