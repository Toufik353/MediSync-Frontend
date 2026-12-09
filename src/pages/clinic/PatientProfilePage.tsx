import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import {
  ArrowLeft,
  CalendarPlus,
  FileText,
  Pill,
  Stethoscope,
  Upload,
  Receipt,
  CalendarClock,
  Eye,
} from 'lucide-react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Attachment, ReportKind } from '@/shared/api/types'
import {
  useAddAttachment,
  useAttachments,
  usePatient,
  usePatientRx,
  usePatientVisits,
  useTimeline,
  useVitalsTrend,
} from '@/shared/api/queries'
import { friendlyMessage, toastError } from '@/shared/api/client'
import { useCan } from '@/shared/hooks/useCan'
import { fmtDate, fmtDateTime } from '@/shared/lib/utils'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  NativeSelect,
  Skeleton,
} from '@/shared/ui/primitives'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/overlays'
import { EmptyState, ErrorState, MaskedPhone, PageSkeleton, PatientBadge } from '@/shared/ui/domain'
import { FileDropzone, FileViewer, UploadProgressRow, uploadFile } from '@/shared/ui/files'
import { RxPreviewDialog } from '@/features/prescription/RxDocumentView'
import { BookAppointmentDialog } from '@/features/appointments/BookAppointmentDialog'
import { usePageTitle } from '@/features/auth/session'

const KIND_LABEL: Record<ReportKind, string> = {
  blood_test: 'Blood test',
  x_ray: 'X-ray',
  scan: 'Scan',
  ecg: 'ECG',
  prescription: 'Old prescription',
  other: 'Other',
}

/** FE-016: patient header, timeline, visits, prescriptions, reports and vitals trend. */
export function PatientProfilePage() {
  usePageTitle('Patient record')
  const { id = '' } = useParams()
  const nav = useNavigate()
  const can = useCan()
  const p = usePatient(id)
  const full = can('patient.read')
  const [rx, setRx] = useState<string | null>(null)
  const [book, setBook] = useState(false)
  if (p.isLoading) return <PageSkeleton />
  if (p.error || !p.data) return <ErrorState message={friendlyMessage(p.error)} onRetry={() => p.refetch()} />
  const pt = p.data
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start gap-3">
        <Button variant="ghost" size="icon-sm" aria-label="Back" onClick={() => nav(-1)}>
          <ArrowLeft />
        </Button>
        <div className="grid flex-1 gap-1">
          <PatientBadge
            name={pt.name}
            ageYears={pt.ageYears}
            gender={pt.gender}
            allergies={full ? pt.allergies : []}
            size="lg"
          />
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <MaskedPhone phone={pt.phone} reveal={can('patient.phone.full')} />
            {pt.bloodGroup && <span>Blood group {pt.bloodGroup}</span>}
            {full && pt.conditions.length > 0 && <span>Conditions: {pt.conditions.join(', ')}</span>}
            <span>Patient since {fmtDate(pt.createdAt)}</span>
          </div>
        </div>
        {can('appointment.manage') && (
          <Button onClick={() => setBook(true)}>
            <CalendarPlus /> Book appointment
          </Button>
        )}
      </div>

      {!full ? (
        <Card className="p-6 text-sm text-muted-foreground">
          Clinical records are visible to doctors only.
        </Card>
      ) : (
        <Tabs defaultValue="timeline">
          <TabsList>
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
            <TabsTrigger value="visits">Visits</TabsTrigger>
            <TabsTrigger value="rx">Prescriptions</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
            <TabsTrigger value="vitals">Vitals</TabsTrigger>
          </TabsList>
          <TabsContent value="timeline">
            <Timeline id={id} onRx={setRx} />
          </TabsContent>
          <TabsContent value="visits">
            <Visits id={id} />
          </TabsContent>
          <TabsContent value="rx">
            <RxList id={id} onOpen={setRx} />
          </TabsContent>
          <TabsContent value="reports">
            <Reports id={id} />
          </TabsContent>
          <TabsContent value="vitals">
            <VitalsTrend id={id} />
          </TabsContent>
        </Tabs>
      )}
      <RxPreviewDialog id={rx} open={!!rx} onOpenChange={(o) => !o && setRx(null)} onSelectVersion={setRx} />
      <BookAppointmentDialog
        open={book}
        onOpenChange={setBook}
        initial={book ? { patient: pt } : undefined}
      />
    </div>
  )
}

const KIND_ICON = {
  visit: <Stethoscope />,
  prescription: <Pill />,
  report: <FileText />,
  appointment: <CalendarClock />,
  payment: <Receipt />,
}

function Timeline({ id, onRx }: { id: string; onRx: (id: string) => void }) {
  const q = useTimeline(id)
  if (q.isLoading) return <Skeleton className="h-48" />
  if (!q.data?.length)
    return (
      <EmptyState
        title="Nothing here yet"
        description="Visits, prescriptions and reports will appear here."
      />
    )
  return (
    <ol className="relative grid gap-3 border-l pl-5">
      {q.data.map((t) => (
        <li key={t.id} className="relative">
          <span className="absolute top-1 -left-[29px] flex size-6 items-center justify-center rounded-full border bg-surface text-muted-foreground [&_svg]:size-3.5">
            {KIND_ICON[t.kind]}
          </span>
          <div className="text-xs text-muted-foreground">{fmtDateTime(t.date)}</div>
          {t.kind === 'prescription' ? (
            <button className="text-left font-medium hover:underline" onClick={() => onRx(t.refId)}>
              {t.title}
            </button>
          ) : (
            <div className="font-medium">{t.title}</div>
          )}
          {t.subtitle && <div className="text-sm text-muted-foreground">{t.subtitle}</div>}
        </li>
      ))}
    </ol>
  )
}

function Visits({ id }: { id: string }) {
  const q = usePatientVisits(id)
  if (q.isLoading) return <Skeleton className="h-48" />
  const list = (q.data ?? []).filter((v) => v.status === 'finalised')
  if (!list.length) return <EmptyState title="No visits yet" />
  return (
    <div className="grid gap-2">
      {list.map((v) => (
        <Card key={v.id} className="grid gap-1.5 p-4 text-sm">
          <div className="flex items-center gap-2">
            <b>{fmtDate(v.date)}</b>
            <span className="text-muted-foreground">· {v.doctorName}</span>
            {v.diagnosis.map((d) => (
              <Badge key={d} variant="outline">
                {d}
              </Badge>
            ))}
          </div>
          {v.complaints && (
            <p>
              <span className="text-muted-foreground">Complaints: </span>
              {v.complaints}
            </p>
          )}
          {v.examination && (
            <p>
              <span className="text-muted-foreground">Examination: </span>
              {v.examination}
            </p>
          )}
          {v.followUpDate && <p className="text-primary">Follow-up {fmtDate(v.followUpDate)}</p>}
        </Card>
      ))}
    </div>
  )
}

function RxList({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  const q = usePatientRx(id)
  if (q.isLoading) return <Skeleton className="h-48" />
  const list = (q.data ?? []).filter((r) => r.status !== 'draft')
  if (!list.length) return <EmptyState title="No prescriptions yet" />
  return (
    <div className="grid gap-2">
      {list.map((r) => (
        <Card key={r.id} className="flex items-center gap-3 p-3">
          <Pill className="size-5 text-primary" />
          <div className="flex-1 text-sm">
            <div className="font-medium">
              {fmtDate(r.finalisedAt ?? r.createdAt)} · v{r.version}{' '}
              {r.status === 'superseded' && <Badge variant="outline">Superseded</Badge>}
            </div>
            <div className="truncate text-muted-foreground">{r.items.map((i) => i.medicine).join(', ')}</div>
          </div>
          <Button size="sm" variant="outline" onClick={() => onOpen(r.id)}>
            <Eye /> View
          </Button>
        </Card>
      ))}
    </div>
  )
}

function Reports({ id }: { id: string }) {
  const q = useAttachments(id)
  const add = useAddAttachment(id)
  const [kind, setKind] = useState<ReportKind>('blood_test')
  const [uploads, setUploads] = useState<{ name: string; pct: number }[]>([])
  const [view, setView] = useState<Attachment | null>(null)
  const onFiles = async (files: File[]) => {
    for (const f of files) {
      setUploads((u) => [...u, { name: f.name, pct: 0 }])
      try {
        const up = await uploadFile(f, (pct) =>
          setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, pct } : x))),
        )
        await add.mutateAsync({ ...up, kind, visitId: null })
        toast.success(`${f.name} uploaded`)
      } catch (e) {
        toastError(e)
      } finally {
        setUploads((u) => u.filter((x) => x.name !== f.name))
      }
    }
  }
  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_320px]">
      <div className="grid content-start gap-2">
        {q.isLoading ? (
          <Skeleton className="h-32" />
        ) : !q.data?.length ? (
          <EmptyState title="No reports yet" />
        ) : (
          q.data.map((a) => (
            <Card key={a.id} className="flex items-center gap-3 p-3 text-sm">
              <FileText className="size-5 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{a.name}</div>
                <div className="text-xs text-muted-foreground">
                  {KIND_LABEL[a.kind]} · {fmtDate(a.createdAt)} ·{' '}
                  {a.uploadedBy === 'patient' ? 'Uploaded by patient' : 'Uploaded by clinic'}
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={() => setView(a)}>
                <Eye /> Open
              </Button>
            </Card>
          ))
        )}
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="size-4" /> Upload report
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <NativeSelect
            value={kind}
            onChange={(e) => setKind(e.target.value as ReportKind)}
            aria-label="Report type"
          >
            {Object.entries(KIND_LABEL).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </NativeSelect>
          <FileDropzone onFiles={(f) => void onFiles(f)} compact />
          {uploads.map((u) => (
            <UploadProgressRow key={u.name} name={u.name} pct={u.pct} />
          ))}
        </CardContent>
      </Card>
      {view && (
        <FileViewer
          fileId={view.fileId}
          name={view.name}
          mime={view.mime}
          open
          onOpenChange={(o) => !o && setView(null)}
        />
      )}
    </div>
  )
}

function VitalsTrend({ id }: { id: string }) {
  const q = useVitalsTrend(id)
  const [metric, setMetric] = useState<'bp' | 'weight' | 'pulse' | 'spo2'>('bp')
  if (q.isLoading) return <Skeleton className="h-72" />
  const data = q.data ?? []
  if (data.length < 2)
    return (
      <EmptyState
        title="Not enough readings yet"
        description="Trends appear after two or more visits with vitals."
      />
    )
  const lines = {
    bp: [
      { key: 'bpSystolic', name: 'Systolic', color: '#0d9488' },
      { key: 'bpDiastolic', name: 'Diastolic', color: '#7c3aed' },
    ],
    weight: [{ key: 'weightKg', name: 'Weight (kg)', color: '#0d9488' }],
    pulse: [{ key: 'pulse', name: 'Pulse (bpm)', color: '#dc2626' }],
    spo2: [{ key: 'spo2', name: 'SpO₂ (%)', color: '#2563eb' }],
  }[metric]
  return (
    <Card className="grid gap-3 p-4">
      <div className="flex gap-1">
        {(['bp', 'weight', 'pulse', 'spo2'] as const).map((m) => (
          <Button
            key={m}
            size="sm"
            variant={metric === m ? 'default' : 'outline'}
            onClick={() => setMetric(m)}
          >
            {{ bp: 'Blood pressure', weight: 'Weight', pulse: 'Pulse', spo2: 'SpO₂' }[m]}
          </Button>
        ))}
      </div>
      <div className="h-72">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ left: -10, right: 10, top: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey="label" fontSize={12} />
            <YAxis fontSize={12} domain={['auto', 'auto']} />
            <Tooltip />
            <Legend formatter={(v) => <span className="text-foreground">{v}</span>} />
            {lines.map((l) => (
              <Line
                key={l.key}
                type="linear"
                dataKey={l.key}
                name={l.name}
                stroke={l.color}
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
