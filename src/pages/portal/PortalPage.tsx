import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  CalendarPlus,
  FileText,
  LogOut,
  Pill,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  Video,
  Eye,
  Building2,
} from 'lucide-react'
import { api, friendlyMessage, toastError } from '@/shared/api/client'
import type { Attachment, AppointmentWithRefs, Gender, Patient, ReportKind } from '@/shared/api/types'
import type { RxDocument } from '@/shared/api/queries'
import { cn, fmtDate, fmtDateTime, fmtTime } from '@/shared/lib/utils'
import { usePatientSession } from '@/shared/stores/session'
import { Button, Card, Field, Input, NativeSelect, Skeleton } from '@/shared/ui/primitives'
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/shared/ui/overlays'
import { EmptyState, ErrorState, Logo, StatusPill, TypeIcon } from '@/shared/ui/domain'
import { FileDropzone, FileViewer, UploadProgressRow, uploadFile } from '@/shared/ui/files'
import { RxPdfViewer } from '@/features/prescription/RxDocumentView'
import { LAST_CLINIC_KEY } from '@/features/portal/PatientOtpLogin'
import { PatientGate } from '@/features/video-call/PatientCallGate'
import { patientLogout, usePageTitle } from '@/features/auth/session'

type PortalAppt = AppointmentWithRefs & { joinOpensAt: string }
type PortalVisit = {
  id: string
  date: string
  diagnosis: string[]
  complaints: string
  doctorName?: string
  followUpDate?: string | null
}
type Me = { patients: Patient[]; clinic: { name: string; slug: string; phone: string } }

const pq = <T,>(path: string, query?: Record<string, string | undefined>) =>
  api<T>(path, { auth: 'patient', query })

/** FE-027/028: the patient's own account — appointments, visits, prescriptions, reports, family and privacy. */
export function PortalPage() {
  usePageTitle('My health')
  return (
    <PatientGate title="Sign in to your account" subtitle="See your appointments, prescriptions and reports.">
      <Portal />
    </PatientGate>
  )
}

function Portal() {
  const nav = useNavigate()
  const { patients, activePatientId, setActivePatient } = usePatientSession()
  const me = useQuery({ queryKey: ['portal', 'me'], queryFn: () => pq<Me>('/patient/me') })
  const list = me.data?.patients ?? patients
  const active = list.find((p) => p.id === activePatientId) ?? list[0]
  const [addOpen, setAddOpen] = useState(false)
  if (me.data?.clinic.slug) localStorage.setItem(LAST_CLINIC_KEY, me.data.clinic.slug)

  return (
    <div className="patient-ui min-h-dvh bg-background">
      <header className="sticky top-0 z-10 border-b bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Logo />
          <span className="hidden truncate text-sm text-muted-foreground sm:block">
            {me.data?.clinic.name}
          </span>
          <div className="ml-auto flex items-center gap-2">
            {me.data && (
              <Button size="sm" variant="outline" asChild>
                <Link to={`/c/${me.data.clinic.slug}`}>
                  <CalendarPlus /> Book
                </Link>
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                await patientLogout()
                nav('/me')
              }}
            >
              <LogOut /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-4 p-4">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Family members">
          {list.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActivePatient(p.id)}
              aria-pressed={p.id === active?.id}
              className={cn(
                'rounded-full border px-3 py-1.5 text-sm',
                p.id === active?.id
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-surface hover:bg-muted',
              )}
            >
              {p.name.split(' ')[0]}
              {p.ageYears != null && <span className="opacity-90"> · {p.ageYears}y</span>}
            </button>
          ))}
          <Button size="sm" variant="ghost" onClick={() => setAddOpen(true)}>
            <UserPlus /> Add family member
          </Button>
        </div>

        {!active ? (
          me.isLoading ? (
            <Skeleton className="h-40" />
          ) : (
            <EmptyState
              title="No patient profile yet"
              description="Book your first appointment to create one."
            />
          )
        ) : (
          <Tabs defaultValue="appointments">
            <TabsList className="w-full overflow-x-auto">
              <TabsTrigger value="appointments">Appointments</TabsTrigger>
              <TabsTrigger value="prescriptions">Prescriptions</TabsTrigger>
              <TabsTrigger value="visits">Visits</TabsTrigger>
              <TabsTrigger value="reports">Reports</TabsTrigger>
              <TabsTrigger value="privacy">Privacy</TabsTrigger>
            </TabsList>
            <TabsContent value="appointments">
              <Appointments patientId={active.id} slug={me.data?.clinic.slug ?? 'sunrise'} />
            </TabsContent>
            <TabsContent value="prescriptions">
              <Prescriptions patientId={active.id} />
            </TabsContent>
            <TabsContent value="visits">
              <Visits patientId={active.id} />
            </TabsContent>
            <TabsContent value="reports">
              <Reports patientId={active.id} />
            </TabsContent>
            <TabsContent value="privacy">
              <Privacy patient={active} />
            </TabsContent>
          </Tabs>
        )}
      </main>
      <AddFamilyDialog open={addOpen} onOpenChange={setAddOpen} onAdded={(p) => setActivePatient(p.id)} />
    </div>
  )
}

function Appointments({ patientId, slug }: { patientId: string; slug: string }) {
  const q = useQuery({
    queryKey: ['portal', 'appointments'],
    queryFn: () => pq<PortalAppt[]>('/patient/appointments'),
    refetchInterval: 30_000,
  })
  if (q.isLoading) return <Skeleton className="h-40" />
  if (q.error) return <ErrorState message={friendlyMessage(q.error)} onRetry={() => q.refetch()} />
  const mine = (q.data ?? []).filter((a) => a.patientId === patientId)
  const now = Date.now()
  const upcoming = mine
    .filter(
      (a) =>
        new Date(a.end).getTime() > now && ['booked', 'checked_in', 'in_consultation'].includes(a.status),
    )
    .reverse()
  const past = mine.filter((a) => !upcoming.includes(a))
  return (
    <div className="grid gap-4">
      <section className="grid gap-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Upcoming</h2>
        {upcoming.length === 0 && (
          <EmptyState
            title="No upcoming appointments"
            action={
              <Button asChild>
                <Link to={`/c/${slug}`}>Book an appointment</Link>
              </Button>
            }
          />
        )}
        {upcoming.map((a) => {
          const canJoin = a.type === 'video' && now >= new Date(a.joinOpensAt).getTime()
          return (
            <Card key={a.id} className="grid gap-3 p-4">
              <div className="flex items-start gap-3">
                <TypeIcon type={a.type} />
                <div className="flex-1">
                  <div className="font-medium">{fmtDateTime(a.start)}</div>
                  <div className="text-sm text-muted-foreground">
                    {a.doctor.name} · {a.doctor.specialty} ·{' '}
                    {a.type === 'video' ? 'Video consultation' : 'At the clinic'}
                  </div>
                  {a.token != null && <div className="mt-1 text-sm">Token #{a.token}</div>}
                </div>
                <StatusPill status={a.status} />
              </div>
              <div className="flex flex-wrap gap-2">
                {a.type === 'video' &&
                  (canJoin ? (
                    <Button asChild>
                      <Link to={`/call/${a.id}/check`}>
                        <Video /> Join call
                      </Link>
                    </Button>
                  ) : (
                    <Button disabled title="Opens 15 minutes before">
                      <Video /> Join opens at {fmtTime(a.joinOpensAt)}
                    </Button>
                  ))}
                {a.status === 'booked' && (
                  <Button variant="outline" asChild>
                    <Link to={`/c/${slug}/manage/${a.id}`}>Reschedule or cancel</Link>
                  </Button>
                )}
              </div>
            </Card>
          )
        })}
      </section>
      {past.length > 0 && (
        <section className="grid gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground">Past</h2>
          {past.map((a) => (
            <Card key={a.id} className="flex items-center gap-3 p-3 text-sm">
              <TypeIcon type={a.type} />
              <div className="flex-1">
                {fmtDateTime(a.start)} · {a.doctor.name}
              </div>
              <StatusPill status={a.status} />
            </Card>
          ))}
        </section>
      )}
    </div>
  )
}

function Prescriptions({ patientId }: { patientId: string }) {
  const q = useQuery({
    queryKey: ['portal', 'rx', patientId],
    queryFn: () => pq<RxDocument[]>('/patient/prescriptions', { patientId }),
  })
  const [open, setOpen] = useState<RxDocument | null>(null)
  if (q.isLoading) return <Skeleton className="h-40" />
  if (q.error) return <ErrorState message={friendlyMessage(q.error)} onRetry={() => q.refetch()} />
  if (!q.data?.length)
    return (
      <EmptyState
        title="No prescriptions yet"
        description="Prescriptions from your consultations will appear here."
      />
    )
  return (
    <div className="grid gap-2">
      {q.data.map((d) => (
        <Card key={d.prescription.id} className="flex items-center gap-3 p-4">
          <Pill className="size-5 text-primary" />
          <div className="flex-1">
            <div className="font-medium">
              {fmtDate(d.prescription.finalisedAt ?? d.prescription.createdAt)}
            </div>
            <div className="text-sm text-muted-foreground">
              {d.doctor.name} · {d.prescription.items.length} medicine
              {d.prescription.items.length === 1 ? '' : 's'}
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => setOpen(d)}>
            <Eye /> View
          </Button>
        </Card>
      ))}
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent title="Prescription" wide className="max-w-3xl">
          {open && <RxPdfViewer doc={open} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Visits({ patientId }: { patientId: string }) {
  const q = useQuery({
    queryKey: ['portal', 'visits', patientId],
    queryFn: () => pq<PortalVisit[]>('/patient/visits', { patientId }),
  })
  if (q.isLoading) return <Skeleton className="h-40" />
  if (q.error) return <ErrorState message={friendlyMessage(q.error)} onRetry={() => q.refetch()} />
  if (!q.data?.length) return <EmptyState title="No visits yet" />
  return (
    <ol className="grid gap-2">
      {q.data.map((v) => (
        <Card key={v.id} className="grid gap-1 p-4">
          <div className="flex items-center gap-2">
            <Stethoscope className="size-4 text-primary" />
            <b>{fmtDate(v.date)}</b>
            <span className="text-sm text-muted-foreground">· {v.doctorName}</span>
          </div>
          {v.diagnosis.length > 0 && <div className="text-sm">Diagnosis: {v.diagnosis.join(', ')}</div>}
          {v.complaints && <div className="text-sm text-muted-foreground">{v.complaints}</div>}
          {v.followUpDate && (
            <div className="text-sm font-medium text-primary">Follow-up on {fmtDate(v.followUpDate)}</div>
          )}
        </Card>
      ))}
    </ol>
  )
}

const KINDS: { value: ReportKind; label: string }[] = [
  { value: 'blood_test', label: 'Blood test' },
  { value: 'x_ray', label: 'X-ray' },
  { value: 'scan', label: 'Scan' },
  { value: 'ecg', label: 'ECG' },
  { value: 'prescription', label: 'Old prescription' },
  { value: 'other', label: 'Other' },
]

function Reports({ patientId }: { patientId: string }) {
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['portal', 'reports', patientId],
    queryFn: () => pq<Attachment[]>('/patient/attachments', { patientId }),
  })
  const [kind, setKind] = useState<ReportKind>('blood_test')
  const [uploads, setUploads] = useState<{ name: string; pct: number }[]>([])
  const [view, setView] = useState<Attachment | null>(null)

  const onFiles = async (files: File[]) => {
    for (const f of files) {
      setUploads((u) => [...u, { name: f.name, pct: 0 }])
      try {
        const up = await uploadFile(
          f,
          (pct) => setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, pct } : x))),
          'patient',
        )
        await api('/patient/attachments', {
          method: 'POST',
          auth: 'patient',
          body: { ...up, patientId, kind },
        })
        toast.success(`${f.name} uploaded. Your doctor can now see it.`)
      } catch (e) {
        toastError(e)
      } finally {
        setUploads((u) => u.filter((x) => x.name !== f.name))
      }
    }
    void qc.invalidateQueries({ queryKey: ['portal', 'reports', patientId] })
  }

  return (
    <div className="grid gap-3">
      <Card className="grid gap-3 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Type of report" className="w-48">
            <NativeSelect value={kind} onChange={(e) => setKind(e.target.value as ReportKind)}>
              {KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        <FileDropzone
          onFiles={(f) => void onFiles(f)}
          label="Upload a report (PDF or photo). On a phone you can use the camera."
        />
        {uploads.map((u) => (
          <UploadProgressRow key={u.name} name={u.name} pct={u.pct} />
        ))}
      </Card>
      {q.isLoading ? (
        <Skeleton className="h-24" />
      ) : !q.data?.length ? (
        <EmptyState title="No reports yet" />
      ) : (
        q.data.map((a) => (
          <Card key={a.id} className="flex items-center gap-3 p-3">
            <FileText className="size-5 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{a.name}</div>
              <div className="text-xs text-muted-foreground">
                {KINDS.find((k) => k.value === a.kind)?.label} · {fmtDate(a.createdAt)} ·{' '}
                {a.uploadedBy === 'patient' ? 'Uploaded by you' : 'From the clinic'}
              </div>
            </div>
            <Button size="sm" variant="outline" onClick={() => setView(a)}>
              <Eye /> Open
            </Button>
          </Card>
        ))
      )}
      {view && (
        <FileViewer
          fileId={view.fileId}
          name={view.name}
          mime={view.mime}
          open
          onOpenChange={(o) => !o && setView(null)}
          auth="patient"
        />
      )}
    </div>
  )
}

function Privacy({ patient }: { patient: Patient }) {
  const [ask, setAsk] = useState<null | 'export' | 'delete' | 'withdraw_consent'>(null)
  const m = useMutation({
    mutationFn: (type: 'export' | 'delete' | 'withdraw_consent') =>
      api<{ reference: string }>('/patient/data-request', {
        method: 'POST',
        auth: 'patient',
        body: { type, patientId: patient.id },
      }),
    onSuccess: (r) => {
      toast.success(`Request received. Reference ${r.reference}. The clinic will respond within 30 days.`)
      setAsk(null)
    },
    onError: toastError,
  })
  const copy = {
    export: {
      title: 'Request a copy of your data?',
      body: 'The clinic will send you a copy of all records it holds about this person.',
    },
    delete: {
      title: 'Request deletion?',
      body: 'The clinic will delete what the law allows. Medical records may need to be kept for a minimum period.',
    },
    withdraw_consent: {
      title: 'Withdraw consent?',
      body: 'The clinic will stop sending reminders and messages. You can still book appointments.',
    },
  }
  return (
    <Card className="grid gap-3 p-4">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-5 text-primary" />
        <b>Your data and consent</b>
      </div>
      <p className="text-sm text-muted-foreground">
        Under India's Digital Personal Data Protection Act you can ask for a copy of your data, ask for it to
        be deleted, or withdraw consent. Requests go to the clinic's privacy contact.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setAsk('export')}>
          Download my data
        </Button>
        <Button variant="outline" onClick={() => setAsk('withdraw_consent')}>
          Withdraw consent
        </Button>
        <Button variant="outline" className="text-danger" onClick={() => setAsk('delete')}>
          Request deletion
        </Button>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Building2 className="size-3.5" /> Records belong to {patient.name.split(' ')[0]}'s profile at this
        clinic only.
      </div>
      <ConfirmDialog
        open={!!ask}
        onOpenChange={(o) => !o && setAsk(null)}
        title={ask ? copy[ask].title : ''}
        description={ask ? copy[ask].body : ''}
        confirmLabel="Send request"
        tone={ask === 'delete' ? 'danger' : 'default'}
        loading={m.isPending}
        onConfirm={() => ask && m.mutate(ask)}
      />
    </Card>
  )
}

function AddFamilyDialog({
  open,
  onOpenChange,
  onAdded,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onAdded: (p: Patient) => void
}) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [dob, setDob] = useState('')
  const [gender, setGender] = useState<Gender>('female')
  const m = useMutation({
    mutationFn: () =>
      api<Patient>('/patient/family', {
        method: 'POST',
        auth: 'patient',
        body: { name: name.trim(), dob: dob || undefined, gender },
      }),
    onSuccess: (p) => {
      const s = usePatientSession.getState()
      usePatientSession.setState({ patients: [...s.patients, p] })
      void qc.invalidateQueries({ queryKey: ['portal', 'me'] })
      onAdded(p)
      onOpenChange(false)
      setName('')
      setDob('')
      toast.success(`${p.name} added`)
    },
    onError: toastError,
  })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Add a family member"
        description="They will share your mobile number for bookings and messages."
      >
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim().length >= 2) m.mutate()
          }}
        >
          <Field label="Full name">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
              required
              minLength={2}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date of birth">
              <Input
                type="date"
                value={dob}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setDob(e.target.value)}
              />
            </Field>
            <Field label="Gender">
              <NativeSelect value={gender} onChange={(e) => setGender(e.target.value as Gender)}>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </NativeSelect>
            </Field>
          </div>
          <Button type="submit" loading={m.isPending}>
            Add
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
