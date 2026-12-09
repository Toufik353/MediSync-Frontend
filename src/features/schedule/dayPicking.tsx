import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { useFindNextFree, useSchedule } from '@/shared/api/queries'
import { addDays, clinicDay } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/primitives'
import type { DayNote } from '@/shared/ui/domain'
import { formatDay } from '@/shared/ui/DateTimePicker'
import { leaveOn } from './scheduleMath'

/** The next `n` clinic days starting today. */
export const nextDays = (n = 14, from = clinicDay()) => Array.from({ length: n }, (_, i) => addDays(from, i))

/** Marks days off and leave days for one doctor (staff screens only; the public page just shows slots). */
export function useDayNotes(doctorId: string | undefined) {
  const q = useSchedule(doctorId)
  return (day: string): DayNote | undefined => {
    if (!q.data) return undefined
    const leave = leaveOn(q.data.leaves, day)
    if (leave) return { label: 'Leave', tone: 'leave' }
    const wd = new Date(`${day}T00:00:00Z`).getUTCDay()
    if (!q.data.blocks.some((b) => b.weekday === wd)) return { label: 'Off', tone: 'off' }
    return undefined
  }
}

/** "Next available: Thu, 11 Dec" — finds the first day with a free slot and jumps there. */
export function NextFreeButton({
  doctorId,
  from,
  type,
  onFound,
}: {
  doctorId: string | undefined
  from: string
  type?: 'clinic' | 'video'
  onFound: (day: string, start: string) => void
}) {
  const find = useFindNextFree()
  const [state, setState] = useState<'idle' | 'busy' | 'none'>('idle')
  if (!doctorId) return null
  if (state === 'none')
    return <p className="text-xs text-muted-foreground">No free time in the next two weeks.</p>
  return (
    <Button
      size="sm"
      variant="outline"
      loading={state === 'busy'}
      onClick={async () => {
        setState('busy')
        const r = await find(doctorId, addDays(from, 1), type).catch(() => null)
        if (r) {
          setState('idle')
          onFound(r.day, r.start)
        } else setState('none')
      }}
    >
      Find the next free day <ArrowRight />
    </Button>
  )
}

export { formatDay }
