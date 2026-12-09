import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Eye,
  FileEdit,
  Keyboard,
  Loader2,
  Mail,
  MessageCircle,
  Plus,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import type { Patient } from '@/shared/api/types'
import {
  useClinic,
  useFinishVisit,
  usePatientVisits,
  useReviseRx,
  useUpdatePatient,
  type ConsultationPayload,
} from '@/shared/api/queries'
import { ApiError, friendlyMessage, toastError } from '@/shared/api/client'
import { addDays, clinicDay, cn, fmtDate } from '@/shared/lib/utils'
import { Badge, Button, Card, Checkbox, Field, Input, Kbd, Textarea } from '@/shared/ui/primitives'
import { Dialog, DialogContent, Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/overlays'
import { AllergyBadges, PatientBadge, StatusPill } from '@/shared/ui/domain'
import {
  PrescriptionBuilder,
  rxErrors,
  type PrescriptionBuilderHandle,
} from '@/features/prescription/PrescriptionBuilder'
import { RxPreviewDialog } from '@/features/prescription/RxDocumentView'
import { useConsultationDraft } from './useConsultationDraft'
import { VitalsInput } from './VitalsInput'
import { DatePicker } from '@/shared/ui/DateTimePicker'

const COMMON_DX = [
  'Viral fever',
  'Acute pharyngitis',
  'Upper respiratory infection',
  'Acute gastroenteritis',
  'Gastritis',
  'Hypertension',
  'Type 2 diabetes',
  'Migraine',
  'Urinary tract infection',
  'Allergic rhinitis',
  'Low back pain',
  'Anaemia',
]

/**
 * FE-017: the doctor's main screen. Left: patient summary + past visits. Middle: vitals, complaints,
 * examination, diagnosis, notes. Right: prescription builder. Used full-screen and inside the video call panel.
 */
export function ConsultationWorkspace({
  data,
  layout = 'full',
  onFinished,
}: {
  data: ConsultationPayload
  layout?: 'full' | 'panel'
  onFinished?: () => void
}) {
  const draft = useConsultationDraft(data)
  const clinic = useClinic()
  const builder = useRef<PrescriptionBuilderHandle>(null)
  const [finishOpen, setFinishOpen] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const [shortcuts, setShortcuts] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const revise = useReviseRx()
  const qc = useQueryClient()
  const finalised = data.visit.status === 'finalised'
  const readOnly = finalised

  // Keyboard map: Alt+M add medicine, Ctrl+Enter finish, ? shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      if (e.altKey && e.key.toLowerCase() === 'm') {
        e.preventDefault()
        builder.current?.focusSearch()
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !readOnly) {
        e.preventDefault()
        tryFinish()
      } else if (e.key === '?' && !typing) setShortcuts(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (draft.dirty) e.preventDefault()
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [draft.dirty])

  const tryFinish = async () => {
    const errs = rxErrors(draft.items)
    if (Object.keys(errs).length) {
      setShowErrors(true)
      toast.error('Add dose and duration for every medicine')
      return
    }
    if (draft.items.some((i) => i.aiDraft)) {
      setShowErrors(true)
      toast.error('Accept or remove the highlighted AI rows first')
      return
    }
    if (!(await draft.save())) return toast.error('Could not save. Check your connection.')
    setFinishOpen(true)
  }

  if (!draft.visit) return null
  const v = draft.visit

  const notes = (
    <div className="grid gap-4">
      <section>
        <h3 className="mb-2 text-sm font-semibold">Vitals</h3>
        <VitalsInput
          value={v.vitals}
          readOnly={readOnly}
          onChange={(vitals) => draft.setVisit({ ...v, vitals })}
        />
      </section>
      <Field label="Complaints" htmlFor="cx-complaints">
        <Textarea
          id="cx-complaints"
          rows={2}
          readOnly={readOnly}
          autoComplete="off"
          value={v.complaints}
          onChange={(e) => draft.setVisit({ ...v, complaints: e.target.value })}
          placeholder="Fever 2 days, sore throat…"
        />
      </Field>
      <Field label="Examination" htmlFor="cx-exam">
        <Textarea
          id="cx-exam"
          rows={2}
          readOnly={readOnly}
          autoComplete="off"
          value={v.examination}
          onChange={(e) => draft.setVisit({ ...v, examination: e.target.value })}
        />
      </Field>
      <DiagnosisInput
        value={v.diagnosis}
        readOnly={readOnly}
        suggestions={[...data.pastDiagnoses, ...COMMON_DX]}
        onChange={(diagnosis) => draft.setVisit({ ...v, diagnosis })}
      />
      <Field label="Private notes (not printed)" htmlFor="cx-notes">
        <Textarea
          id="cx-notes"
          rows={2}
          readOnly={readOnly}
          autoComplete="off"
          value={v.notes}
          onChange={(e) => draft.setVisit({ ...v, notes: e.target.value })}
        />
      </Field>
    </div>
  )

  const rx = (
    <div className="grid gap-3">
      {finalised && data.prescription && (
        <div className="flex flex-wrap items-center gap-2 rounded-md bg-success-soft p-2 text-sm text-success">
          <CheckCircle2 className="size-4" /> Finalised (v{data.prescription.version})
          <Button
            size="sm"
            variant="outline"
            className="ml-auto"
            onClick={() => setPreview(data.prescription!.id)}
          >
            <Eye /> Preview
          </Button>
          <Button
            size="sm"
            variant="outline"
            loading={revise.isPending}
            onClick={() =>
              revise.mutate(data.prescription!.id, {
                onSuccess: () => {
                  qc.invalidateQueries({ queryKey: ['consultation', data.appointment.id] })
                  toast.info('New version started. The old one is marked superseded when you finish.')
                },
                onError: toastError,
              })
            }
          >
            <FileEdit /> Revise
          </Button>
        </div>
      )}
      <PrescriptionBuilder
        ref={builder}
        items={draft.items}
        advice={draft.advice}
        onChange={draft.setItems}
        onAdviceChange={draft.setAdvice}
        readOnly={!draft.editableRx}
        aiEnabled={!!clinic.data?.settings.flags.aiDictation}
        showErrors={showErrors}
      />
    </div>
  )

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <SaveIndicator
          saving={draft.saving}
          savedAt={draft.savedAt}
          dirty={draft.dirty}
          error={draft.error}
        />
        <div className="ml-auto flex gap-2">
          {layout === 'full' && (
            <Button variant="ghost" size="sm" onClick={() => setShortcuts(true)}>
              <Keyboard /> Shortcuts
            </Button>
          )}
          {!readOnly && (
            <Button onClick={tryFinish} size={layout === 'panel' ? 'sm' : 'default'}>
              <CheckCircle2 /> Finish consultation <Kbd>Ctrl ↵</Kbd>
            </Button>
          )}
        </div>
      </div>

      {layout === 'full' ? (
        <div className="grid gap-4 xl:grid-cols-[280px_1fr_1fr]">
          <PatientSummary data={data} />
          <Card className="p-4">{notes}</Card>
          <Card className="p-4">
            <h3 className="mb-3 text-sm font-semibold">Prescription</h3>
            {rx}
          </Card>
        </div>
      ) : (
        <Tabs defaultValue="rx">
          <TabsList className="w-full">
            <TabsTrigger value="summary">Summary</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
            <TabsTrigger value="rx">Prescription</TabsTrigger>
          </TabsList>
          <TabsContent value="summary">
            <PatientSummary data={data} />
          </TabsContent>
          <TabsContent value="notes">{notes}</TabsContent>
          <TabsContent value="rx">{rx}</TabsContent>
        </Tabs>
      )}

      <FinishDialog
        open={finishOpen}
        onOpenChange={setFinishOpen}
        data={data}
        hasRx={draft.items.length > 0}
        onDone={(rxId) => {
          setFinishOpen(false)
          if (rxId) setPreview(rxId)
          else onFinished?.()
        }}
      />
      <RxPreviewDialog
        id={preview}
        open={!!preview}
        onSelectVersion={setPreview}
        onOpenChange={(o) => {
          if (!o) {
            setPreview(null)
            onFinished?.()
          }
        }}
      />
      <Dialog open={shortcuts} onOpenChange={setShortcuts}>
        <DialogContent title="Keyboard shortcuts">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <dt>
              <Kbd>Ctrl K</Kbd>
            </dt>
            <dd>Search patients</dd>
            <dt>
              <Kbd>Alt M</Kbd>
            </dt>
            <dd>Add medicine</dd>
            <dt>
              <Kbd>Ctrl Enter</Kbd>
            </dt>
            <dd>Finish consultation</dd>
            <dt>
              <Kbd>?</Kbd>
            </dt>
            <dd>Show this list</dd>
            <dt>
              <Kbd>Tab</Kbd>
            </dt>
            <dd>Next field (medicine → dose → days)</dd>
          </dl>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SaveIndicator({
  saving,
  savedAt,
  dirty,
  error,
}: {
  saving: boolean
  savedAt: Date | null
  dirty: boolean
  error: boolean
}) {
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 5000)
    return () => clearInterval(t)
  }, [])
  if (error)
    return (
      <span className="flex items-center gap-1.5 text-xs text-danger">
        <CloudOff className="size-3.5" /> Not saved. Retrying…
      </span>
    )
  if (saving)
    return (
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" /> Saving…
      </span>
    )
  if (dirty)
    return <span className="text-xs text-muted-foreground">Unsaved changes · autosaves every 10 s</span>
  if (savedAt) {
    const s = Math.round((Date.now() - savedAt.getTime()) / 1000)
    return (
      <span className="text-xs text-success">
        Saved {s < 5 ? 'just now' : s < 60 ? `${s}s ago` : `${Math.round(s / 60)} min ago`}
      </span>
    )
  }
  return <span className="text-xs text-muted-foreground">All changes saved</span>
}

function DiagnosisInput({
  value,
  onChange,
  suggestions,
  readOnly,
}: {
  value: string[]
  onChange: (v: string[]) => void
  suggestions: string[]
  readOnly?: boolean
}) {
  const [text, setText] = useState('')
  const sugg = Array.from(new Set(suggestions))
    .filter((s) => !value.includes(s) && (!text || s.toLowerCase().includes(text.toLowerCase())))
    .slice(0, 6)
  const add = (d: string) => {
    if (d.trim() && !value.includes(d.trim())) onChange([...value, d.trim()])
    setText('')
  }
  return (
    <div className="grid gap-1.5">
      <label className="text-sm font-medium" htmlFor="cx-dx">
        Diagnosis
      </label>
      <div className="flex flex-wrap gap-1.5">
        {value.map((d) => (
          <Badge key={d} variant="default" className="py-1 text-sm">
            {d}
            {!readOnly && (
              <button
                type="button"
                aria-label={`Remove ${d}`}
                onClick={() => onChange(value.filter((x) => x !== d))}
              >
                <X className="size-3" />
              </button>
            )}
          </Badge>
        ))}
      </div>
      {!readOnly && (
        <>
          <Input
            id="cx-dx"
            value={text}
            autoComplete="off"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add(text)
              }
            }}
            placeholder="Type and press Enter"
          />
          <div className="flex flex-wrap gap-1">
            {sugg.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => add(s)}
                className="flex cursor-pointer items-center gap-0.5 rounded-full border px-2 py-0.5 text-xs text-muted-foreground hover:border-primary hover:text-primary"
              >
                <Plus className="size-3" /> {s}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export function PatientSummary({ data }: { data: ConsultationPayload }) {
  const p = data.patient
  const visits = usePatientVisits(p.id)
  const [open, setOpen] = useState<string | null>(null)
  return (
    <Card className="grid content-start gap-3 p-4">
      <PatientBadge name={p.name} ageYears={p.ageYears} gender={p.gender} allergies={p.allergies} size="lg" />
      <div className="flex flex-wrap gap-1.5">
        {p.bloodGroup && <Badge variant="outline">Blood {p.bloodGroup}</Badge>}
        <AllergyBadges allergies={p.allergies} />
        {!p.allergies.length && <Badge variant="muted">No known allergies</Badge>}
        {p.conditions.map((c) => (
          <Badge key={c} variant="info">
            {c}
          </Badge>
        ))}
      </div>
      <QuickClinicalEdit patient={p} />
      {data.appointment.reason && (
        <div className="rounded-md bg-muted p-2 text-sm">
          <span className="text-xs font-medium text-muted-foreground">Reason given when booking</span>
          <div>{data.appointment.reason}</div>
        </div>
      )}
      <div>
        <h3 className="mb-1.5 text-sm font-semibold">Past visits</h3>
        {!visits.data?.length && <p className="text-sm text-muted-foreground">First visit.</p>}
        <ol className="grid gap-1.5">
          {visits.data
            ?.filter((x) => x.id !== data.visit.id)
            .slice(0, 6)
            .map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => setOpen(open === x.id ? null : x.id)}
                  className="w-full cursor-pointer rounded-md border p-2 text-left text-sm hover:bg-muted/50"
                >
                  <div className="flex justify-between gap-2">
                    <span className="font-medium">{x.diagnosis.join(', ') || 'Consultation'}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {fmtDate(x.date, { day: 'numeric', month: 'short' })}
                    </span>
                  </div>
                  {open === x.id && (
                    <div className="mt-1 grid gap-0.5 text-xs text-muted-foreground">
                      <span>{x.complaints}</span>
                      {x.vitals.bpSystolic && (
                        <span>
                          BP {x.vitals.bpSystolic}/{x.vitals.bpDiastolic} · Wt {x.vitals.weightKg ?? '—'} kg
                        </span>
                      )}
                      <span>{x.doctorName}</span>
                    </div>
                  )}
                </button>
              </li>
            ))}
        </ol>
      </div>
    </Card>
  )
}

function QuickClinicalEdit({ patient }: { patient: Patient }) {
  const [open, setOpen] = useState(false)
  const [allergies, setAllergies] = useState(patient.allergies.join(', '))
  const [conditions, setConditions] = useState(patient.conditions.join(', '))
  const [blood, setBlood] = useState(patient.bloodGroup ?? '')
  const upd = useUpdatePatient(patient.id)
  const split = (s: string) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
  return (
    <>
      <button
        type="button"
        className="w-fit text-xs text-primary hover:underline"
        onClick={() => setOpen(true)}
      >
        Edit allergies & conditions
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Allergies and conditions">
          <Field label="Allergies (comma separated)" htmlFor="qa-all">
            <Input
              id="qa-all"
              autoComplete="off"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
            />
          </Field>
          <Field label="Chronic conditions" htmlFor="qa-cond">
            <Input
              id="qa-cond"
              autoComplete="off"
              value={conditions}
              onChange={(e) => setConditions(e.target.value)}
            />
          </Field>
          <Field label="Blood group" htmlFor="qa-bg">
            <Input id="qa-bg" autoComplete="off" value={blood} onChange={(e) => setBlood(e.target.value)} />
          </Field>
          <div className="flex justify-end">
            <Button
              loading={upd.isPending}
              onClick={() =>
                upd.mutate(
                  { allergies: split(allergies), conditions: split(conditions), bloodGroup: blood || null },
                  { onSuccess: () => (toast.success('Updated'), setOpen(false)), onError: toastError },
                )
              }
            >
              Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function FinishDialog({
  open,
  onOpenChange,
  data,
  hasRx,
  onDone,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  data: ConsultationPayload
  hasRx: boolean
  onDone: (rxId: string | null) => void
}) {
  const finish = useFinishVisit()
  const [follow, setFollow] = useState<string>('')
  const [wa, setWa] = useState(true)
  const [email, setEmail] = useState(!!data.patient.email)
  const today = clinicDay()
  const chips: [string, number][] = [
    ['3 days', 3],
    ['1 week', 7],
    ['2 weeks', 14],
    ['1 month', 30],
  ]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Finish consultation"
        description={`${data.patient.name} · ${data.appointment.doctor.name}`}
      >
        <div className="grid gap-4">
          {data.patient.allergies.length > 0 && (
            <p className="flex items-center gap-2 rounded-md bg-danger-soft p-2 text-sm text-danger">
              <AlertTriangle className="size-4" /> Allergies: {data.patient.allergies.join(', ')}. Check the
              prescription.
            </p>
          )}
          <div className="grid gap-2">
            <span className="text-sm font-medium">Follow-up</span>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant={!follow ? 'default' : 'outline'} onClick={() => setFollow('')}>
                None
              </Button>
              {chips.map(([l, d]) => (
                <Button
                  key={l}
                  size="sm"
                  variant={follow === addDays(today, d) ? 'default' : 'outline'}
                  onClick={() => setFollow(addDays(today, d))}
                >
                  {l}
                </Button>
              ))}
              <DatePicker
                className="h-8 w-48"
                min={today}
                value={follow}
                onChange={setFollow}
                aria-label="Follow-up date"
                placeholder="Follow-up date"
              />
            </div>
          </div>
          {hasRx && (
            <div className="grid gap-2">
              <span className="text-sm font-medium">Send prescription to the patient</span>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={wa} onChange={(e) => setWa(e.target.checked)} />{' '}
                <MessageCircle className="size-4 text-success" /> WhatsApp ({data.patient.phone})
              </label>
              <label className={cn('flex items-center gap-2 text-sm', !data.patient.email && 'opacity-60')}>
                <Checkbox
                  checked={email}
                  disabled={!data.patient.email}
                  onChange={(e) => setEmail(e.target.checked)}
                />{' '}
                <Mail className="size-4 text-info" /> Email{' '}
                {data.patient.email ? `(${data.patient.email})` : '(no email on file)'}
              </label>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Finishing locks the visit notes and the prescription. You can still issue a revised version later.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Keep editing
            </Button>
            <Button
              loading={finish.isPending}
              onClick={() =>
                finish.mutate(
                  {
                    visitId: data.visit.id,
                    followUpDate: follow || null,
                    send: [...(wa ? ['whatsapp' as const] : []), ...(email ? ['email' as const] : [])],
                  },
                  {
                    onSuccess: (r) => {
                      toast.success(
                        hasRx ? 'Consultation finished. Prescription sent.' : 'Consultation finished',
                      )
                      onDone(r.prescription?.id ?? null)
                    },
                    onError: (e) => toast.error(e instanceof ApiError ? e.message : friendlyMessage(e)),
                  },
                )
              }
            >
              Finalise {hasRx ? 'and send' : ''}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function ConsultHeader({ data }: { data: ConsultationPayload }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <h1 className="text-lg font-semibold">Consultation</h1>
      <StatusPill status={data.appointment.status} />
      <span className="text-sm text-muted-foreground">
        {data.appointment.doctor.name} · {data.appointment.type === 'video' ? 'Video' : 'In clinic'}
        {data.appointment.token ? ` · Token ${data.appointment.token}` : ''}
      </span>
    </div>
  )
}
