import type { ConsultMode, Leave, ScheduleBlock } from '@/shared/api/types'

/** Monday-first, as clinics in India plan their week. */
export const DAYS = [
  [1, 'Mon', 'Monday'],
  [2, 'Tue', 'Tuesday'],
  [3, 'Wed', 'Wednesday'],
  [4, 'Thu', 'Thursday'],
  [5, 'Fri', 'Friday'],
  [6, 'Sat', 'Saturday'],
  [0, 'Sun', 'Sunday'],
] as const

export const MODE_META: Record<ConsultMode, { label: string; short: string; bar: string; dot: string }> = {
  both: { label: 'Clinic + video', short: 'Both', bar: 'bg-primary text-white', dot: 'bg-primary' },
  clinic: {
    label: 'Clinic only',
    short: 'Clinic',
    bar: 'bg-primary-soft text-primary ring-1 ring-inset ring-primary/40',
    dot: 'bg-primary-soft ring-1 ring-primary/50',
  },
  video: { label: 'Video only', short: 'Video', bar: 'bg-violet-600 text-white', dot: 'bg-violet-600' },
}

export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
export const toHHmm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

export const uid = () => Math.random().toString(36).slice(2, 9)

export const dayBlocks = (blocks: ScheduleBlock[], wd: number) =>
  blocks.filter((b) => b.weekday === wd).sort((a, b) => a.start.localeCompare(b.start))

export function validateBlocks(blocks: ScheduleBlock[]) {
  const errors: Record<string, string> = {}
  for (const [wd] of DAYS) {
    const day = dayBlocks(blocks, wd)
    day.forEach((b, i) => {
      if (b.start >= b.end) errors[b.id] = 'End must be after start'
      else if (i > 0 && b.start < day[i - 1]!.end) errors[b.id] = 'Overlaps the session before'
    })
  }
  return errors
}

/** Weekly totals for the summary tiles. */
export function weekStats(blocks: ScheduleBlock[]) {
  let minutes = 0
  let slots = 0
  let video = 0
  const days = new Set<number>()
  for (const b of blocks) {
    const len = Math.max(0, toMin(b.end) - toMin(b.start))
    if (!len) continue
    minutes += len
    slots += Math.floor(len / b.slotMinutes)
    if (b.mode !== 'clinic') video += len
    days.add(b.weekday)
  }
  return { days: days.size, hours: minutes / 60, slots, videoHours: video / 60 }
}

export const fmtHours = (h: number) => (Number.isInteger(h) ? `${h}` : h.toFixed(1)).replace(/\.0$/, '')

/** Gaps between sessions on one day, shown as breaks. */
export function breaks(day: ScheduleBlock[]) {
  const out: { start: string; end: string }[] = []
  for (let i = 1; i < day.length; i++)
    if (day[i]!.start > day[i - 1]!.end) out.push({ start: day[i - 1]!.end, end: day[i]!.start })
  return out
}

type Session = [start: string, end: string, mode?: ConsultMode]
export const PRESETS: { id: string; label: string; hint: string; days: Record<number, Session[]> }[] = [
  {
    id: 'split',
    label: 'Morning and evening clinic',
    hint: 'Mon–Sat 9–2 and 4–10, Sunday morning',
    days: {
      ...Object.fromEntries(
        [1, 2, 3, 4, 5, 6].map((d) => [
          d,
          [
            ['09:00', '14:00'],
            ['16:00', '22:00'],
          ],
        ]),
      ),
      0: [['10:00', '14:00']],
    },
  },
  {
    id: 'office',
    label: 'Day shift with lunch break',
    hint: 'Mon–Fri 9–1 and 2–6, Saturday 9–1',
    days: {
      ...Object.fromEntries(
        [1, 2, 3, 4, 5].map((d) => [
          d,
          [
            ['09:00', '13:00'],
            ['14:00', '18:00'],
          ],
        ]),
      ),
      6: [['09:00', '13:00']],
    },
  },
  {
    id: 'mornings',
    label: 'Mornings only',
    hint: 'Mon–Sat 9 am – 1 pm',
    days: Object.fromEntries([1, 2, 3, 4, 5, 6].map((d) => [d, [['09:00', '13:00']]])),
  },
  {
    id: 'evenings',
    label: 'Evenings only',
    hint: 'Mon–Sat 5 pm – 9 pm',
    days: Object.fromEntries([1, 2, 3, 4, 5, 6].map((d) => [d, [['17:00', '21:00']]])),
  },
  {
    id: 'video',
    label: 'Clinic days plus video evenings',
    hint: 'Mon–Sat 10–2 in clinic, Mon–Fri 7–9 pm video',
    days: {
      ...Object.fromEntries(
        [1, 2, 3, 4, 5].map((d) => [
          d,
          [
            ['10:00', '14:00', 'clinic'],
            ['19:00', '21:00', 'video'],
          ],
        ]),
      ),
      6: [['10:00', '14:00', 'clinic']],
    },
  },
]

export function applyPreset(p: (typeof PRESETS)[number], slotMinutes: number): ScheduleBlock[] {
  return Object.entries(p.days).flatMap(([wd, sessions]) =>
    sessions.map(([start, end, mode]) => ({
      id: uid(),
      weekday: Number(wd),
      start,
      end,
      mode: mode ?? 'both',
      slotMinutes,
    })),
  )
}

/** Is this YYYY-MM-DD inside any leave? */
export const leaveOn = (leaves: Leave[], day: string) => leaves.find((l) => l.from <= day && day <= l.to)

export const leaveDays = (l: Leave) =>
  Math.round((Date.parse(`${l.to}T00:00:00Z`) - Date.parse(`${l.from}T00:00:00Z`)) / 86400_000) + 1
