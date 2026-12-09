import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Command } from 'cmdk'
import { ArrowDown, ArrowUp, BookmarkPlus, Check, FileStack, Pill, Star, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import type { FoodTiming, RxItem } from '@/shared/api/types'
import { useMedicines, useSaveTemplate, useTemplates } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { parseDosage, totalQuantity } from '@/shared/lib/dosage'
import { cn } from '@/shared/lib/utils'
import { Badge, Button, Field, Input, Kbd, Textarea } from '@/shared/ui/primitives'
import {
  Dialog,
  DialogContent,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  Popover,
  PopoverAnchor,
  PopoverContent,
} from '@/shared/ui/overlays'
import { DictationButton } from './DictationButton'

export const TIMINGS: { id: FoodTiming; label: string }[] = [
  { id: 'after_food', label: 'After food' },
  { id: 'before_food', label: 'Before food' },
  { id: 'empty_stomach', label: 'Empty stomach' },
  { id: 'with_food', label: 'With food' },
  { id: 'any', label: 'Any time' },
]
export const timingLabel = (t: FoodTiming) => TIMINGS.find((x) => x.id === t)?.label ?? t

const rid = () => `rxi_${Math.random().toString(36).slice(2, 9)}`

export function rxErrors(items: RxItem[]) {
  const e: Record<string, string> = {}
  for (const i of items) {
    if (!i.dose.trim()) e[i.id] = 'Dose is required'
    else if (!parseDosage(i.dose)) e[i.id] = 'Use 1-0-1, BD, TDS, OD, HS or SOS'
    else if (!i.days || i.days < 1) e[i.id] = 'Duration is required'
  }
  return e
}

export interface PrescriptionBuilderHandle {
  focusSearch: () => void
}

/** FE-018: faster than writing by hand. Favourites first, dosage shortcuts, templates, keyboard-friendly. */
export const PrescriptionBuilder = forwardRef<
  PrescriptionBuilderHandle,
  {
    items: RxItem[]
    advice: string
    onChange: (items: RxItem[]) => void
    onAdviceChange: (advice: string) => void
    readOnly?: boolean
    aiEnabled?: boolean
    showErrors?: boolean
  }
>(function PrescriptionBuilder(
  { items, advice, onChange, onAdviceChange, readOnly, aiEnabled, showErrors },
  ref,
) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const meds = useMedicines(query)
  // Results arrive after typing, so keep the top match highlighted: Enter then adds it.
  const [highlight, setHighlight] = useState('')
  useEffect(() => {
    setHighlight(meds.data?.[0]?.id ?? (query.trim().length > 2 ? '__free' : ''))
  }, [meds.data, query])
  const templates = useTemplates()
  const [saveTpl, setSaveTpl] = useState(false)
  const errors = rxErrors(items)
  useImperativeHandle(ref, () => ({ focusSearch: () => inputRef.current?.focus() }))

  const add = (medicine: string, unmatched = false) => {
    const row: RxItem = { id: rid(), medicine, dose: '', timing: 'after_food', days: 5, unmatched }
    onChange([...items, row])
    setQuery('')
    setOpen(false)
    // Move straight to the dose of the new row.
    setTimeout(() => document.getElementById(`dose-${row.id}`)?.focus(), 30)
  }
  const patch = (id: string, p: Partial<RxItem>) =>
    onChange(items.map((i) => (i.id === id ? { ...i, ...p } : i)))
  const move = (idx: number, dir: -1 | 1) => {
    const next = [...items]
    const [r] = next.splice(idx, 1)
    next.splice(idx + dir, 0, r!)
    onChange(next)
  }

  return (
    <div className="grid gap-3">
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <Command
            shouldFilter={false}
            value={highlight}
            onValueChange={setHighlight}
            className="relative min-w-0 flex-1"
            onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          >
            <Popover open={open && query.length > 0} onOpenChange={setOpen}>
              <PopoverAnchor asChild>
                <div className="relative">
                  <Pill className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                  <Command.Input
                    ref={inputRef}
                    value={query}
                    onValueChange={(v) => (setQuery(v), setOpen(true))}
                    onFocus={() => setOpen(true)}
                    placeholder="Add medicine…  (Alt+M)"
                    autoComplete="off"
                    spellCheck={false}
                    aria-label="Search medicines"
                    className="h-9 w-full rounded-md border bg-surface pl-8 pr-3 text-sm outline-none focus:border-primary"
                  />
                </div>
              </PopoverAnchor>
              <PopoverContent
                align="start"
                className="w-[var(--radix-popover-trigger-width)] min-w-72 p-1"
                onOpenAutoFocus={(e) => e.preventDefault()}
                onInteractOutside={(e) => {
                  if (e.target instanceof Node && inputRef.current?.contains(e.target)) e.preventDefault()
                }}
              >
                <Command.List className="max-h-72 overflow-y-auto">
                  {meds.data?.map((m) => (
                    <Command.Item
                      key={m.id}
                      value={m.id}
                      onSelect={() => add(`${m.name} ${m.strength}`)}
                      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm data-[selected=true]:bg-muted"
                    >
                      {m.favourite ? (
                        <Star className="size-3.5 fill-warning text-warning" />
                      ) : (
                        <span className="size-3.5" />
                      )}
                      <span className="font-medium">{m.name}</span>
                      <span className="text-muted-foreground">{m.strength}</span>
                      <span className="ml-auto text-xs text-muted-foreground">{m.form}</span>
                    </Command.Item>
                  ))}
                  {query.trim().length > 2 && (
                    <Command.Item
                      value="__free"
                      onSelect={() => add(query.trim(), true)}
                      className="cursor-pointer rounded px-2 py-1.5 text-sm data-[selected=true]:bg-muted"
                    >
                      Add “{query.trim()}” as written
                    </Command.Item>
                  )}
                </Command.List>
              </PopoverContent>
            </Popover>
          </Command>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <FileStack /> Template
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Add from template</DropdownMenuLabel>
              {templates.data?.map((t) => (
                <DropdownMenuItem
                  key={t.id}
                  onSelect={() => {
                    onChange([...items, ...t.items.map((i) => ({ ...i, id: rid() }))])
                    if (!advice && t.advice) onAdviceChange(t.advice)
                    toast.success(`Added “${t.name}”`)
                  }}
                >
                  {t.name} <span className="ml-auto text-xs text-muted-foreground">{t.items.length}</span>
                </DropdownMenuItem>
              ))}
              {!templates.data?.length && (
                <div className="px-2 py-1.5 text-sm text-muted-foreground">No templates yet</div>
              )}
              <DropdownMenuItem disabled={!items.length} onSelect={() => setSaveTpl(true)}>
                <BookmarkPlus /> Save current as template
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {aiEnabled && (
            <DictationButton
              onDraft={(rows) => onChange([...items, ...rows.map((r) => ({ ...r, id: rid() }))])}
            />
          )}
        </div>
      )}

      <ol className="grid gap-2" aria-label="Medicines">
        {!items.length && (
          <li className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
            No medicines yet. Search above or add a template.
          </li>
        )}
        {items.map((i, idx) => {
          const parsed = parseDosage(i.dose)
          const qty = totalQuantity(parsed, i.days)
          const err = showErrors || i.dose ? errors[i.id] : undefined
          return (
            <li
              key={i.id}
              className={cn(
                'rounded-md border bg-surface p-2.5',
                i.aiDraft && 'border-yellow-300 bg-yellow-50',
                i.unmatched && i.aiDraft && 'border-danger/50 bg-danger-soft',
                err && showErrors && 'border-danger',
              )}
            >
              <div className="flex items-start gap-2">
                <span className="mt-1 w-5 text-xs font-semibold text-muted-foreground">{idx + 1}.</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {readOnly ? (
                      <span className="font-medium">{i.medicine}</span>
                    ) : (
                      <input
                        value={i.medicine}
                        onChange={(e) => patch(i.id, { medicine: e.target.value })}
                        aria-label="Medicine"
                        autoComplete="off"
                        className="min-w-0 flex-1 rounded border-transparent bg-transparent px-1 font-medium outline-none hover:border-border focus:border-primary"
                      />
                    )}
                    {i.unmatched && <Badge variant="danger">Not in medicine list</Badge>}
                    {i.aiDraft && <Badge variant="warning">AI draft: review</Badge>}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <div className="grid">
                      <Input
                        id={`dose-${i.id}`}
                        value={i.dose}
                        readOnly={readOnly}
                        onChange={(e) => patch(i.id, { dose: e.target.value })}
                        placeholder="1-0-1 / BD"
                        aria-label="Dose"
                        aria-invalid={!!err && err.startsWith('Use')}
                        autoComplete="off"
                        className="h-8 w-28 font-mono"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <Input
                        type="number"
                        min={1}
                        value={i.days || ''}
                        readOnly={readOnly}
                        onChange={(e) => patch(i.id, { days: Number(e.target.value) })}
                        aria-label="Days"
                        className="h-8 w-16"
                      />
                      <span className="text-xs text-muted-foreground">days</span>
                    </div>
                    <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="When to take">
                      {TIMINGS.slice(0, 4).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          role="radio"
                          aria-checked={i.timing === t.id}
                          disabled={readOnly}
                          onClick={() => patch(i.id, { timing: t.id })}
                          className={cn(
                            'cursor-pointer rounded-full border px-2 py-0.5 text-xs',
                            i.timing === t.id
                              ? 'border-primary bg-primary-soft text-primary'
                              : 'text-muted-foreground',
                          )}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-1 text-xs">
                    {err ? (
                      <span className="text-danger">{err}</span>
                    ) : parsed ? (
                      <span className="text-muted-foreground">
                        {parsed.label}
                        {qty ? ` · ${qty} total` : ''}
                      </span>
                    ) : null}
                  </div>
                  {(!readOnly || i.instructions) && (
                    <input
                      value={i.instructions ?? ''}
                      readOnly={readOnly}
                      onChange={(e) => patch(i.id, { instructions: e.target.value })}
                      placeholder="Instructions (optional)"
                      aria-label="Instructions"
                      autoComplete="off"
                      className="mt-1 w-full rounded border-transparent bg-transparent px-1 text-xs outline-none hover:border-border focus:border-primary"
                    />
                  )}
                </div>
                {!readOnly && (
                  <div className="flex flex-col gap-0.5">
                    {i.aiDraft ? (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Accept AI row"
                        title="Accept"
                        onClick={() => patch(i.id, { aiDraft: false })}
                      >
                        <Check className="text-success" />
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Move up"
                          disabled={idx === 0}
                          onClick={() => move(idx, -1)}
                        >
                          <ArrowUp />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Move down"
                          disabled={idx === items.length - 1}
                          onClick={() => move(idx, 1)}
                        >
                          <ArrowDown />
                        </Button>
                      </>
                    )}
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Remove"
                      onClick={() => onChange(items.filter((x) => x.id !== i.id))}
                    >
                      {i.aiDraft ? <X className="text-danger" /> : <Trash2 />}
                    </Button>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ol>

      <Field label="Advice" htmlFor="rx-advice">
        <Textarea
          id="rx-advice"
          rows={2}
          readOnly={readOnly}
          value={advice}
          onChange={(e) => onAdviceChange(e.target.value)}
          autoComplete="off"
          placeholder="Diet, rest, warning signs…"
        />
      </Field>
      {!readOnly && (
        <p className="text-xs text-muted-foreground">
          Shortcuts: <Kbd>1-0-1</Kbd> <Kbd>BD</Kbd> <Kbd>TDS</Kbd> <Kbd>OD</Kbd> <Kbd>HS</Kbd> <Kbd>SOS</Kbd>
        </p>
      )}
      <SaveTemplateDialog open={saveTpl} onOpenChange={setSaveTpl} items={items} advice={advice} />
    </div>
  )
})

function SaveTemplateDialog({
  open,
  onOpenChange,
  items,
  advice,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  items: RxItem[]
  advice: string
}) {
  const [name, setName] = useState('')
  const save = useSaveTemplate()
  useEffect(() => {
    setName('')
  }, [open])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Save as template"
        description={`${items.length} medicine(s) and the advice will be saved.`}
      >
        <Field label="Template name" htmlFor="tpl-name">
          <Input
            id="tpl-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Viral fever adult"
          />
        </Field>
        <div className="flex justify-end">
          <Button
            disabled={name.trim().length < 2}
            loading={save.isPending}
            onClick={() =>
              save.mutate(
                { name: name.trim(), items: items.map(({ id: _id, aiDraft: _a, ...rest }) => rest), advice },
                {
                  onSuccess: () => (toast.success('Template saved'), onOpenChange(false)),
                  onError: toastError,
                },
              )
            }
          >
            Save template
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
