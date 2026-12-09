import { useEffect, useMemo, useState } from 'react'
import { Copy, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import type { ConsultMode, ScheduleBlock } from '@/shared/api/types'
import { useSaveSchedule, useSchedule } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { Button, NativeSelect, Skeleton } from '@/shared/ui/primitives'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/overlays'
import { TimePicker } from '@/shared/ui/DateTimePicker'

const DAYS = [
  [1, 'Mon'],
  [2, 'Tue'],
  [3, 'Wed'],
  [4, 'Thu'],
  [5, 'Fri'],
  [6, 'Sat'],
  [0, 'Sun'],
] as const

const uid = () => Math.random().toString(36).slice(2, 9)

export function validateBlocks(blocks: ScheduleBlock[]) {
  const errors: Record<string, string> = {}
  for (const [wd] of DAYS) {
    const day = blocks.filter((b) => b.weekday === wd).sort((a, b) => a.start.localeCompare(b.start))
    day.forEach((b, i) => {
      if (b.start >= b.end) errors[b.id] = 'End must be after start'
      else if (i > 0 && b.start < day[i - 1]!.end) errors[b.id] = 'Overlaps the block before'
    })
  }
  return errors
}

export function WeeklyScheduleEditor({
  doctorId,
  onSaved,
  saveLabel = 'Save schedule',
}: {
  doctorId: string
  onSaved?: () => void
  saveLabel?: string
}) {
  const q = useSchedule(doctorId)
  const save = useSaveSchedule(doctorId)
  const [blocks, setBlocks] = useState<ScheduleBlock[]>([])
  const [dirty, setDirty] = useState(false)
  useEffect(() => {
    if (q.data) {
      setBlocks(q.data.blocks)
      setDirty(false)
    }
  }, [q.data])
  const errors = useMemo(() => validateBlocks(blocks), [blocks])
  const update = (next: ScheduleBlock[]) => {
    setBlocks(next)
    setDirty(true)
  }

  if (q.isLoading) return <Skeleton className="h-96" />

  return (
    <div className="grid gap-3">
      <div className="overflow-hidden rounded-lg border">
        {DAYS.map(([wd, label]) => {
          const day = blocks.filter((b) => b.weekday === wd).sort((a, b) => a.start.localeCompare(b.start))
          return (
            <div
              key={wd}
              className="grid gap-2 border-b p-3 last:border-b-0 md:grid-cols-[64px_1fr_auto] md:items-start"
            >
              <div className="pt-1.5 text-sm font-semibold">{label}</div>
              <div className="grid gap-2">
                {!day.length && <div className="pt-1.5 text-sm text-muted-foreground">Not available</div>}
                {day.map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center gap-2">
                    <TimePicker
                      aria-label={`${label} start`}
                      value={b.start}
                      from="06:00"
                      to="23:30"
                      className="w-32"
                      onChange={(t) => update(blocks.map((x) => (x.id === b.id ? { ...x, start: t } : x)))}
                    />
                    <span className="text-muted-foreground">to</span>
                    <TimePicker
                      aria-label={`${label} end`}
                      value={b.end}
                      from="06:00"
                      to="23:30"
                      className="w-32"
                      onChange={(t) => update(blocks.map((x) => (x.id === b.id ? { ...x, end: t } : x)))}
                    />
                    <NativeSelect
                      aria-label="Mode"
                      value={b.mode}
                      className="w-36"
                      onChange={(e) =>
                        update(
                          blocks.map((x) =>
                            x.id === b.id ? { ...x, mode: e.target.value as ConsultMode } : x,
                          ),
                        )
                      }
                    >
                      <option value="both">Clinic + video</option>
                      <option value="clinic">Clinic only</option>
                      <option value="video">Video only</option>
                    </NativeSelect>
                    <NativeSelect
                      aria-label="Slot length"
                      value={b.slotMinutes}
                      className="w-28"
                      onChange={(e) =>
                        update(
                          blocks.map((x) =>
                            x.id === b.id ? { ...x, slotMinutes: Number(e.target.value) } : x,
                          ),
                        )
                      }
                    >
                      {[10, 15, 20, 30].map((m) => (
                        <option key={m} value={m}>
                          {m} min
                        </option>
                      ))}
                    </NativeSelect>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove block"
                      onClick={() => update(blocks.filter((x) => x.id !== b.id))}
                    >
                      <Trash2 />
                    </Button>
                    {errors[b.id] && <span className="text-xs text-danger">{errors[b.id]}</span>}
                  </div>
                ))}
              </div>
              <div className="flex gap-1 md:justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const last = day[day.length - 1]
                    const start = last ? last.end : '09:00'
                    const [h, m] = start.split(':').map(Number)
                    const end = `${String(Math.min(23, (h ?? 9) + 3)).padStart(2, '0')}:${String(m ?? 0).padStart(2, '0')}`
                    update([
                      ...blocks,
                      {
                        id: uid(),
                        weekday: wd,
                        start,
                        end,
                        mode: 'both',
                        slotMinutes: last?.slotMinutes ?? 15,
                      },
                    ])
                  }}
                >
                  <Plus /> Block
                </Button>
                <CopyDay
                  disabled={!day.length}
                  onCopy={(targets) =>
                    update([
                      ...blocks.filter((b) => !targets.includes(b.weekday)),
                      ...targets.flatMap((t) => day.map((b) => ({ ...b, id: uid(), weekday: t }))),
                    ])
                  }
                  from={wd}
                />
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex items-center justify-end gap-3">
        {dirty && <span className="text-sm text-muted-foreground">Unsaved changes</span>}
        <Button
          loading={save.isPending}
          disabled={Object.keys(errors).length > 0}
          onClick={() =>
            save.mutate(blocks, {
              onSuccess: () => {
                toast.success('Schedule saved')
                setDirty(false)
                onSaved?.()
              },
              onError: toastError,
            })
          }
        >
          {saveLabel}
        </Button>
      </div>
    </div>
  )
}

function CopyDay({
  from,
  onCopy,
  disabled,
}: {
  from: number
  onCopy: (targets: number[]) => void
  disabled?: boolean
}) {
  const [sel, setSel] = useState<number[]>([])
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" disabled={disabled} aria-label="Copy this day to other days">
          <Copy />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56" align="end">
        <p className="mb-2 text-xs font-medium text-muted-foreground">Copy to</p>
        <div className="flex flex-wrap gap-1">
          {DAYS.filter(([d]) => d !== from).map(([d, l]) => (
            <button
              key={d}
              type="button"
              className={cn(
                'rounded border px-2 py-1 text-xs',
                sel.includes(d) && 'border-primary bg-primary-soft text-primary',
              )}
              onClick={() => setSel(sel.includes(d) ? sel.filter((x) => x !== d) : [...sel, d])}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSel([1, 2, 3, 4, 5, 6].filter((d) => d !== from))}
          >
            Mon–Sat
          </Button>
          <Button
            size="sm"
            className="ml-auto"
            disabled={!sel.length}
            onClick={() => {
              onCopy(sel)
              setSel([])
              setOpen(false)
            }}
          >
            Copy
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
