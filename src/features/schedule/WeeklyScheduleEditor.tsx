import { useEffect, useMemo, useRef, useState } from 'react'
import { useBlocker } from 'react-router'
import { Building2, CalendarClock, Clock3, Copy, LayoutTemplate, Plus, Video, X } from 'lucide-react'
import { toast } from 'sonner'
import type { ConsultMode, ScheduleBlock } from '@/shared/api/types'
import { useSaveSchedule, useSchedule } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { clinicDay, cn } from '@/shared/lib/utils'
import { Button, NativeSelect, Skeleton, Switch } from '@/shared/ui/primitives'
import {
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/ui/overlays'
import { TimePicker, fmtHHmm } from '@/shared/ui/DateTimePicker'
import {
  DAYS,
  MODE_META,
  PRESETS,
  applyPreset,
  breaks,
  dayBlocks,
  fmtHours,
  leaveOn,
  toHHmm,
  toMin,
  uid,
  validateBlocks,
  weekStats,
} from './scheduleMath'
import { WeekTimeline } from './WeekTimeline'

export { validateBlocks } from './scheduleMath'

const SLOT_LENGTHS = [10, 15, 20, 30, 45, 60]
const weekdayOf = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay()

/** FE-008: weekly hours for one doctor — a picture of the week, then a compact editor per day. */
export function WeeklyScheduleEditor({
  doctorId,
  onSaved,
  saveLabel = 'Save schedule',
  readOnly = false,
}: {
  doctorId: string
  onSaved?: () => void
  saveLabel?: string
  readOnly?: boolean
}) {
  const q = useSchedule(doctorId)
  const save = useSaveSchedule(doctorId)
  const [blocks, setBlocks] = useState<ScheduleBlock[]>([])
  const [dirty, setDirty] = useState(false)
  const [presetAsk, setPresetAsk] = useState<(typeof PRESETS)[number] | 'clear' | null>(null)
  const remembered = useRef<Record<number, ScheduleBlock[]>>({})
  const rows = useRef<Record<string, HTMLDivElement | null>>({})

  useEffect(() => {
    if (q.data) {
      setBlocks(q.data.blocks)
      setDirty(false)
    }
  }, [q.data])

  const errors = useMemo(() => validateBlocks(blocks), [blocks])
  const stats = useMemo(() => weekStats(blocks), [blocks])
  const slotLengths = [...new Set(blocks.map((b) => b.slotMinutes))]
  const slot = slotLengths.length === 1 ? slotLengths[0]! : slotLengths.length ? 0 : 15
  const today = clinicDay()

  // Ask before leaving the page with unsaved hours.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname,
  )
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const update = (next: ScheduleBlock[]) => {
    setBlocks(next)
    setDirty(true)
  }
  const patch = (id: string, p: Partial<ScheduleBlock>) =>
    update(blocks.map((x) => (x.id === id ? { ...x, ...p } : x)))

  const toggleDay = (wd: number, on: boolean) => {
    const day = dayBlocks(blocks, wd)
    if (!on) {
      remembered.current[wd] = day
      update(blocks.filter((b) => b.weekday !== wd))
      return
    }
    // Turn back on with what it had, else the most common working day, else 9–1.
    const template = remembered.current[wd] ??
      DAYS.map(([d]) => dayBlocks(blocks, d)).find((d) => d.length) ?? [
        {
          id: '',
          weekday: wd,
          start: '09:00',
          end: '13:00',
          mode: 'both' as ConsultMode,
          slotMinutes: slot || 15,
        },
      ]
    update([...blocks, ...template.map((b) => ({ ...b, id: uid(), weekday: wd }))])
  }

  const addSession = (wd: number) => {
    const day = dayBlocks(blocks, wd)
    const last = day[day.length - 1]
    const start = last ? Math.min(toMin(last.end) + 60, 22 * 60) : 9 * 60
    const end = Math.min(start + 3 * 60, 23 * 60 + 30)
    update([
      ...blocks,
      {
        id: uid(),
        weekday: wd,
        start: toHHmm(start),
        end: toHHmm(end),
        mode: last?.mode ?? 'both',
        slotMinutes: slot || 15,
      },
    ])
  }

  const doSave = () =>
    save.mutate(blocks, {
      onSuccess: () => {
        toast.success('Schedule saved. Booking slots are updated.')
        setDirty(false)
        onSaved?.()
      },
      onError: toastError,
    })

  if (q.isLoading) return <Skeleton className="h-[28rem]" />
  const errorCount = Object.keys(errors).length

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          [CalendarClock, 'Working days', `${stats.days} of 7`],
          [Clock3, 'Hours a week', `${fmtHours(stats.hours)} h`],
          [LayoutTemplate, 'Bookable slots', `${stats.slots} / week`],
          [Video, 'Open for video', `${fmtHours(stats.videoHours)} h`],
        ].map(([Icon, label, value]) => {
          const I = Icon as typeof Clock3
          return (
            <div
              key={label as string}
              className="flex items-center gap-3 rounded-lg border bg-background/50 px-3 py-2.5"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary">
                <I className="size-4" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-xs text-muted-foreground">{label as string}</div>
                <div className="text-sm font-semibold tabular-nums">{value as string}</div>
              </div>
            </div>
          )
        })}
      </div>

      <WeekTimeline
        blocks={blocks}
        errors={errors}
        todayWeekday={weekdayOf(today)}
        leaveToday={leaveOn(q.data?.leaves ?? [], today)}
        onPick={
          readOnly
            ? undefined
            : (b) => {
                const el = rows.current[b.id]
                el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                el?.querySelector('select')?.focus()
              }
        }
      />

      {!readOnly && (
        <>
          <div className="flex flex-wrap items-center gap-2 border-t pt-4">
            <h3 className="mr-auto text-sm font-semibold">Edit hours</h3>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              Appointment length
              <NativeSelect
                aria-label="Appointment length"
                className="h-8 w-28"
                value={slot}
                onChange={(e) => update(blocks.map((b) => ({ ...b, slotMinutes: Number(e.target.value) })))}
              >
                {slot === 0 && <option value={0}>Mixed</option>}
                {SLOT_LENGTHS.map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </NativeSelect>
            </label>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <LayoutTemplate /> Templates
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel>Replace the week with</DropdownMenuLabel>
                {PRESETS.map((p) => (
                  <DropdownMenuItem
                    key={p.id}
                    onSelect={() => setPresetAsk(p)}
                    className="flex-col items-start gap-0"
                  >
                    <span className="font-medium">{p.label}</span>
                    <span className="text-xs text-muted-foreground">{p.hint}</span>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setPresetAsk('clear')} className="text-danger">
                  Clear the whole week
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="divide-y rounded-lg border">
            {DAYS.map(([wd, label, long]) => {
              const day = dayBlocks(blocks, wd)
              const on = day.length > 0
              const gaps = breaks(day)
              return (
                <div
                  key={wd}
                  className={cn(
                    'relative grid gap-3 p-3 sm:grid-cols-[104px_1fr_auto] sm:items-start',
                    !on && 'bg-muted/30',
                  )}
                >
                  <div className="flex items-center gap-3 sm:pt-1.5">
                    <Switch
                      checked={on}
                      onCheckedChange={(v) => toggleDay(wd, v)}
                      aria-label={`${long} working`}
                    />
                    <span className={cn('text-sm font-medium', !on && 'text-muted-foreground')}>
                      <span className="sm:hidden">{long}</span>
                      <span className="max-sm:hidden">{label}</span>
                    </span>
                  </div>
                  <div className="grid min-w-0 gap-2">
                    {!on && <p className="text-sm text-muted-foreground sm:pt-1.5">Day off. No bookings.</p>}
                    {day.map((b, i) => (
                      <div key={b.id} className="grid gap-1">
                        {i > 0 && gaps.find((g) => g.end === b.start) && (
                          <div className="flex items-center gap-2 py-0.5 text-xs text-muted-foreground">
                            <span className="h-px flex-1 border-t border-dashed" />
                            Break {fmtHHmm(day[i - 1]!.end)} – {fmtHHmm(b.start)}
                            <span className="h-px flex-1 border-t border-dashed" />
                          </div>
                        )}
                        <div
                          ref={(el) => {
                            rows.current[b.id] = el
                          }}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <TimePicker
                            aria-label={`${long} session ${i + 1} start`}
                            value={b.start}
                            from="06:00"
                            to="23:30"
                            className="w-[7.75rem]"
                            onChange={(t) => patch(b.id, { start: t })}
                          />
                          <span className="text-sm text-muted-foreground">–</span>
                          <TimePicker
                            aria-label={`${long} session ${i + 1} end`}
                            value={b.end}
                            from="06:00"
                            to="23:30"
                            className="w-[7.75rem]"
                            onChange={(t) => patch(b.id, { end: t })}
                          />
                          <ModeToggle
                            value={b.mode}
                            onChange={(m) => patch(b.id, { mode: m })}
                            label={`${long} session ${i + 1}`}
                          />
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Remove ${long} session ${i + 1}`}
                            onClick={() => update(blocks.filter((x) => x.id !== b.id))}
                          >
                            <X />
                          </Button>
                          {errors[b.id] && <span className="w-full text-xs text-danger">{errors[b.id]}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-0.5 max-sm:absolute max-sm:top-2.5 max-sm:right-2 sm:justify-end sm:pt-0.5">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => addSession(wd)}
                      aria-label={`Add a session on ${long}`}
                      title="Add a session"
                    >
                      <Plus />
                    </Button>
                    <CopyDay
                      from={wd}
                      fromLabel={long}
                      disabled={!on}
                      onCopy={(targets) =>
                        update([
                          ...blocks.filter((b) => !targets.includes(b.weekday)),
                          ...targets.flatMap((t) => day.map((b) => ({ ...b, id: uid(), weekday: t }))),
                        ])
                      }
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <div
            className={cn(
              'sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-3 rounded-lg border bg-surface/95 px-3 py-2.5 shadow-sm backdrop-blur transition-shadow',
              dirty && 'border-primary/40 shadow-md',
            )}
          >
            <span className="mr-auto text-sm text-muted-foreground" role="status">
              {errorCount
                ? `Fix ${errorCount} time ${errorCount === 1 ? 'clash' : 'clashes'} to save`
                : dirty
                  ? 'You have unsaved changes'
                  : 'All changes saved'}
            </span>
            {dirty && (
              <Button variant="ghost" onClick={() => (setBlocks(q.data?.blocks ?? []), setDirty(false))}>
                Discard
              </Button>
            )}
            <Button loading={save.isPending} disabled={errorCount > 0 || !dirty} onClick={doSave}>
              {saveLabel}
            </Button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={!!presetAsk}
        onOpenChange={(o) => !o && setPresetAsk(null)}
        title={
          typeof presetAsk === 'object' && presetAsk ? `Use “${presetAsk.label}”?` : 'Clear the whole week?'
        }
        description="This replaces the hours below. Nothing changes for patients until you save."
        confirmLabel={presetAsk === 'clear' ? 'Clear week' : 'Use template'}
        tone={presetAsk === 'clear' ? 'danger' : 'default'}
        onConfirm={() => {
          update(presetAsk === 'clear' || !presetAsk ? [] : applyPreset(presetAsk, slot || 15))
          setPresetAsk(null)
        }}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(o) => !o && blocker.state === 'blocked' && blocker.reset()}
        title="Leave without saving?"
        description="Your changes to the weekly hours will be lost."
        confirmLabel="Leave page"
        tone="danger"
        onConfirm={() => blocker.state === 'blocked' && blocker.proceed()}
      />
    </div>
  )
}

function ModeToggle({
  value,
  onChange,
  label,
}: {
  value: ConsultMode
  onChange: (m: ConsultMode) => void
  label: string
}) {
  const opts: [ConsultMode, typeof Building2 | null, string][] = [
    ['clinic', Building2, 'Clinic'],
    ['video', Video, 'Video'],
    ['both', null, 'Both'],
  ]
  return (
    <div
      role="radiogroup"
      aria-label={`${label} type`}
      className="inline-flex h-9 items-center rounded-md border bg-surface p-0.5"
    >
      {opts.map(([m, Icon, l]) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={value === m}
          title={MODE_META[m].label}
          onClick={() => onChange(m)}
          className={cn(
            'inline-flex h-full cursor-pointer items-center gap-1 rounded px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground [&_svg]:size-3.5',
            value === m && 'bg-primary-soft text-primary hover:text-primary',
          )}
        >
          {Icon ? <Icon /> : null}
          {l}
        </button>
      ))}
    </div>
  )
}

function CopyDay({
  from,
  fromLabel,
  onCopy,
  disabled,
}: {
  from: number
  fromLabel: string
  onCopy: (targets: number[]) => void
  disabled?: boolean
}) {
  const [sel, setSel] = useState<number[]>([])
  const [open, setOpen] = useState(false)
  const others = DAYS.filter(([d]) => d !== from)
  return (
    <Popover open={open} onOpenChange={(o) => (setOpen(o), setSel([]))}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={disabled}
          aria-label={`Copy ${fromLabel} to other days`}
          title="Copy to other days"
        >
          <Copy />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64" align="end">
        <p className="mb-2 text-sm font-medium">Copy {fromLabel}’s hours to</p>
        <div className="grid gap-1">
          {others.map(([d, , long]) => (
            <label
              key={d}
              className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-muted"
            >
              <input
                type="checkbox"
                className="size-4 accent-[var(--color-primary)]"
                checked={sel.includes(d)}
                onChange={() => setSel(sel.includes(d) ? sel.filter((x) => x !== d) : [...sel, d])}
              />
              {long}
            </label>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1 border-t pt-2">
          <Button size="sm" variant="ghost" onClick={() => setSel([1, 2, 3, 4, 5].filter((d) => d !== from))}>
            Weekdays
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSel(others.map(([d]) => d))}>
            All days
          </Button>
          <Button
            size="sm"
            className="ml-auto"
            disabled={!sel.length}
            onClick={() => {
              onCopy(sel)
              setOpen(false)
              toast.success(`Copied to ${sel.length} ${sel.length === 1 ? 'day' : 'days'}. Save to apply.`)
            }}
          >
            Copy
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
