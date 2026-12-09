import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Eye, FileEdit, Keyboard } from 'lucide-react'
import { toast } from 'sonner'
import { useClinic, useReviseRx, type ConsultationPayload } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { Button, Card, Field, Kbd, Textarea } from '@/shared/ui/primitives'
import { Dialog, DialogContent, Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/overlays'
import {
  PrescriptionBuilder,
  rxErrors,
  type PrescriptionBuilderHandle,
} from '@/features/prescription/PrescriptionBuilder'
import { RxPreviewDialog } from '@/features/prescription/RxDocumentView'
import { useConsultationDraft } from './useConsultationDraft'
import { VitalsInput } from './VitalsInput'
import { SaveIndicator } from './SaveIndicator'
import { COMMON_DIAGNOSES, DiagnosisInput } from './DiagnosisInput'
import { PatientSummary } from './PatientSummary'
import { FinishConsultDialog } from './FinishConsultDialog'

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
        void tryFinish()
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
        suggestions={[...data.pastDiagnoses, ...COMMON_DIAGNOSES]}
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

      <FinishConsultDialog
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
