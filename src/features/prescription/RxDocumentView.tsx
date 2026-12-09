import { useEffect, useRef, useState } from 'react'
import { Download, Mail, MessageCircle, Printer, History } from 'lucide-react'
import { toast } from 'sonner'
import { useRxDocument, useSendRx, type RxDocument } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { bmi, cn, fmtDate, fmtDateTime } from '@/shared/lib/utils'
import { parseDosage } from '@/shared/lib/dosage'
import { Badge, Button, Skeleton } from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'
import { timingLabel } from './PrescriptionBuilder'

/** The printable prescription (what the patient receives as a PDF). */
export function RxDocumentView({ doc }: { doc: RxDocument }) {
  const { prescription: rx, doctor, clinic, patient, visit } = doc
  const v = visit?.vitals
  const b = bmi(v?.weightKg, v?.heightCm)
  return (
    <article className="print-area relative mx-auto w-full max-w-[720px] bg-white p-8 text-[13px] text-slate-900 shadow-sm ring-1 ring-border">
      {rx.status === 'superseded' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rotate-[-20deg] rounded border-4 border-danger/40 px-6 py-2 text-5xl font-bold text-danger/30">
            SUPERSEDED
          </span>
        </div>
      )}
      <header className="flex items-start justify-between gap-4 border-b-2 border-primary pb-3">
        <div className="flex items-center gap-3">
          {clinic.logoFileId ? (
            <img src={`/api/public/files/${clinic.logoFileId}`} alt="" className="size-14 object-contain" />
          ) : null}
          <div>
            <div className="text-lg font-bold text-primary">{clinic.name}</div>
            <div className="text-xs text-slate-600">
              {clinic.address}, {clinic.city} · {clinic.phone}
            </div>
            {clinic.letterheadNote && <div className="text-xs text-slate-600">{clinic.letterheadNote}</div>}
          </div>
        </div>
        <div className="text-right">
          <div className="font-semibold">{doctor.name}</div>
          <div className="text-xs text-slate-600">{doctor.qualification}</div>
          <div className="text-xs text-slate-600">{doctor.specialty}</div>
          <div className="text-xs text-slate-600">Reg. No. {doctor.registrationNo}</div>
        </div>
      </header>

      <section className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 rounded bg-slate-50 p-3 text-xs">
        <div>
          <b>Patient:</b> {patient.name}
        </div>
        <div className="text-right">
          <b>Date:</b> {fmtDate(rx.finalisedAt ?? rx.createdAt)}
        </div>
        <div>
          <b>Age/Sex:</b> {patient.ageYears ?? '—'} / {patient.gender[0]?.toUpperCase()}
        </div>
        <div className="text-right">
          <b>Rx ID:</b> {rx.id.slice(-8).toUpperCase()} · v{rx.version}
        </div>
        {patient.allergies.length > 0 && (
          <div className="col-span-2 font-semibold text-danger">
            Allergies: {patient.allergies.join(', ')}
          </div>
        )}
      </section>

      {visit && (
        <section className="mt-3 grid gap-1 text-xs">
          {v && Object.values(v).some((x) => x != null) && (
            <div>
              <b>Vitals:</b>{' '}
              {[
                v.bpSystolic && v.bpDiastolic && `BP ${v.bpSystolic}/${v.bpDiastolic}`,
                v.pulse && `Pulse ${v.pulse}`,
                v.tempC && `Temp ${v.tempC}°C`,
                v.spo2 && `SpO₂ ${v.spo2}%`,
                v.weightKg && `Wt ${v.weightKg} kg`,
                b && `BMI ${b}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          )}
          {visit.complaints && (
            <div>
              <b>Complaints:</b> {visit.complaints}
            </div>
          )}
          {visit.diagnosis.length > 0 && (
            <div>
              <b>Diagnosis:</b> {visit.diagnosis.join(', ')}
            </div>
          )}
        </section>
      )}

      <section className="mt-4">
        <div className="mb-1 text-2xl font-serif font-bold text-primary">℞</div>
        <table className="w-full text-left text-xs">
          <thead className="border-b text-slate-500">
            <tr>
              <th className="py-1.5 pr-2">#</th>
              <th className="py-1.5 pr-2">Medicine</th>
              <th className="py-1.5 pr-2">Dose</th>
              <th className="py-1.5 pr-2">When</th>
              <th className="py-1.5">Duration</th>
            </tr>
          </thead>
          <tbody>
            {rx.items.map((i, n) => (
              <tr key={i.id} className="border-b border-slate-100 align-top">
                <td className="py-1.5 pr-2">{n + 1}</td>
                <td className="py-1.5 pr-2">
                  <div className="font-semibold">{i.medicine}</div>
                  {i.instructions && <div className="text-slate-500">{i.instructions}</div>}
                </td>
                <td className="py-1.5 pr-2">
                  <div className="font-mono">{parseDosage(i.dose)?.pattern ?? i.dose}</div>
                  <div className="text-slate-500">{parseDosage(i.dose)?.label}</div>
                </td>
                <td className="py-1.5 pr-2">{timingLabel(i.timing)}</td>
                <td className="py-1.5">{i.days} days</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {rx.advice && (
        <section className="mt-3 text-xs">
          <b>Advice:</b> {rx.advice}
        </section>
      )}
      {rx.followUpDate && (
        <section className="mt-1 text-xs">
          <b>Follow-up:</b> {fmtDate(rx.followUpDate)}
        </section>
      )}

      <footer className="mt-8 flex items-end justify-between">
        <p className="max-w-xs text-[10px] text-slate-500">
          This prescription was issued electronically. {doc.visit ? '' : ''}Valid with the doctor’s
          registration number.
        </p>
        <div className="text-center">
          {doctor.signatureFileId ? (
            <img
              src={`/api/public/files/${doctor.signatureFileId}`}
              alt="Doctor’s signature"
              className="mx-auto h-12 object-contain"
            />
          ) : (
            <div className="h-12 font-[cursive] text-lg italic text-slate-600">
              {doctor.name.replace('Dr. ', '')}
            </div>
          )}
          <div className="border-t pt-1 text-xs">{doctor.name}</div>
        </div>
      </footer>
    </article>
  )
}

/**
 * FE-019: the real PDF (react-pdf) shown in the browser's PDF viewer, with Download and Print.
 * Phones get the HTML page instead (mobile browsers show only the first page of an embedded PDF),
 * and the HTML page is also the fallback if the PDF can't be built.
 */
export function RxPdfViewer({ doc, className }: { doc: RxDocument; className?: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  const narrow = typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches
  const fileName = `prescription-${doc.prescription.id.slice(-8).toLowerCase()}-v${doc.prescription.version}.pdf`
  useEffect(() => {
    let alive = true
    let made: string | null = null
    setUrl(null)
    setFailed(false)
    import('./RxPdf')
      .then((m) => m.buildRxPdf(doc))
      .then((blob) => {
        made = URL.createObjectURL(blob)
        if (alive) setUrl(made)
        else URL.revokeObjectURL(made)
      })
      .catch((e) => {
        console.error('[rx pdf]', e)
        if (alive) setFailed(true)
      })
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [doc])

  const download = () => {
    if (!url) return
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.click()
  }
  const print = () => {
    try {
      frame.current?.contentWindow?.focus()
      frame.current?.contentWindow?.print()
    } catch {
      window.print()
    }
  }

  return (
    <div className={cn('grid gap-2', className)}>
      <div className="no-print flex flex-wrap gap-2">
        <Button size="sm" onClick={download} disabled={!url} loading={!url && !failed}>
          <Download /> Download PDF
        </Button>
        <Button size="sm" variant="outline" onClick={narrow || failed || !url ? () => window.print() : print}>
          <Printer /> Print
        </Button>
        {failed && (
          <span className="self-center text-xs text-muted-foreground">
            PDF unavailable, showing the printable page.
          </span>
        )}
      </div>
      {!narrow && !failed ? (
        url ? (
          <iframe
            ref={frame}
            src={url}
            title="Prescription PDF"
            className="h-[68vh] w-full rounded-md border bg-white animate-in"
          />
        ) : (
          <Skeleton className="h-[68vh]" />
        )
      ) : (
        <div className="max-h-[68vh] overflow-y-auto rounded-md bg-muted p-2">
          <RxDocumentView doc={doc} />
        </div>
      )}
    </div>
  )
}

/** FE-019: PDF preview in a modal, print, send via WhatsApp / email with status, and version history. */
export function RxPreviewDialog({
  id,
  open,
  onOpenChange,
  onSelectVersion,
}: {
  id: string | null
  open: boolean
  onOpenChange: (o: boolean) => void
  onSelectVersion?: (id: string) => void
}) {
  const q = useRxDocument(open ? id : null)
  const send = useSendRx()
  const rx = q.data?.prescription
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Prescription" wide className="max-w-4xl">
        {!q.data ? (
          <Skeleton className="h-[70vh]" />
        ) : (
          <div className="grid gap-4 md:grid-cols-[1fr_220px]">
            <RxPdfViewer doc={q.data} />
            <aside className="grid content-start gap-3 no-print">
              <Button
                variant="outline"
                disabled={rx?.status !== 'final'}
                loading={send.isPending && send.variables?.channel === 'whatsapp'}
                onClick={() =>
                  send.mutate(
                    { id: rx!.id, channel: 'whatsapp' },
                    { onSuccess: () => toast.success('Sent on WhatsApp'), onError: toastError },
                  )
                }
              >
                <MessageCircle /> Send on WhatsApp
              </Button>
              <Button
                variant="outline"
                disabled={rx?.status !== 'final'}
                loading={send.isPending && send.variables?.channel === 'email'}
                onClick={() =>
                  send.mutate(
                    { id: rx!.id, channel: 'email' },
                    {
                      onSuccess: (r) =>
                        r.sentVia.at(-1)?.status === 'failed'
                          ? toast.error('No email on file for this patient')
                          : toast.success('Sent by email'),
                      onError: toastError,
                    },
                  )
                }
              >
                <Mail /> Send by email
              </Button>
              {rx && rx.sentVia.length > 0 && (
                <div className="grid gap-1 rounded-md border p-2 text-xs">
                  <div className="font-medium">Delivery</div>
                  {rx.sentVia.map((s, i) => (
                    <div key={i} className="flex items-center justify-between gap-2">
                      <span className="capitalize">{s.channel}</span>
                      <Badge variant={s.status === 'failed' ? 'danger' : 'success'}>{s.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
              <div className="grid gap-1 rounded-md border p-2 text-xs">
                <div className="flex items-center gap-1 font-medium">
                  <History className="size-3.5" /> Versions
                </div>
                {q.data.versions.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    disabled={!onSelectVersion}
                    onClick={() => onSelectVersion?.(v.id)}
                    className={cn(
                      'flex items-center justify-between rounded px-1 py-0.5 text-left',
                      v.id === id && 'bg-muted',
                    )}
                  >
                    <span>
                      v{v.version} {v.finalisedAt ? `· ${fmtDateTime(v.finalisedAt)}` : ''}
                    </span>
                    <Badge
                      variant={
                        v.status === 'final' ? 'success' : v.status === 'superseded' ? 'muted' : 'warning'
                      }
                    >
                      {v.status}
                    </Badge>
                  </button>
                ))}
              </div>
            </aside>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
