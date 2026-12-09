import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import QRCode from 'qrcode'
import { toast } from 'sonner'
import { Check, Copy, Download, ExternalLink, PartyPopper } from 'lucide-react'
import { api, toastError } from '@/shared/api/client'
import type { StaffUser } from '@/shared/api/types'
import {
  useClinic,
  useDoctors,
  useInviteStaff,
  useSaveDoctor,
  useUpdateClinic,
  useStaff,
} from '@/shared/api/queries'
import { cn } from '@/shared/lib/utils'
import { Badge, Button, Card, CardContent, Field, Input, Textarea } from '@/shared/ui/primitives'
import { FileDropzone, uploadFile } from '@/shared/ui/files'
import { PageSkeleton } from '@/shared/ui/domain'
import { DoctorForm } from '@/features/staff/DoctorForm'
import { WeeklyScheduleEditor } from '@/features/schedule/WeeklyScheduleEditor'
import { usePageTitle } from '@/features/auth/session'
import { useStaffSession } from '@/shared/stores/session'
import { useQueryClient } from '@tanstack/react-query'

const STEPS = [
  'Clinic details',
  'Logo & letterhead',
  'Doctors',
  'Schedules',
  'Invite reception',
  'Booking link',
]

/** FE-006: clinic goes live in under 15 minutes. Progress is saved on the server so it can be resumed. */
export function OnboardingPage() {
  usePageTitle('Set up your clinic')
  const clinic = useClinic()
  const update = useUpdateClinic()
  const [step, setStep] = useState<number | null>(null)
  useEffect(() => {
    if (clinic.data && step === null) setStep(Math.min(clinic.data.onboardingStep, 5))
  }, [clinic.data, step])
  if (!clinic.data || step === null) return <PageSkeleton />

  const go = (n: number) => {
    setStep(n)
    if (n > clinic.data!.onboardingStep) update.mutate({ onboardingStep: n })
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <div>
        <h1 className="text-xl font-semibold">Set up {clinic.data.name}</h1>
        <p className="text-sm text-muted-foreground">
          Six short steps. You can leave and come back; your progress is saved.
        </p>
      </div>
      <ol className="grid grid-cols-3 gap-2 md:grid-cols-6" aria-label="Setup progress">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button
              type="button"
              disabled={i > clinic.data!.onboardingStep}
              onClick={() => setStep(i)}
              aria-current={i === step ? 'step' : undefined}
              className={cn(
                'flex w-full items-center gap-2 rounded-md border p-2 text-left text-xs disabled:cursor-not-allowed disabled:opacity-50',
                i === step && 'border-primary bg-primary-soft text-primary',
              )}
            >
              <span
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                  i < clinic.data!.onboardingStep ? 'bg-success text-white' : 'bg-muted',
                )}
              >
                {i < clinic.data!.onboardingStep ? <Check className="size-3" /> : i + 1}
              </span>
              {s}
            </button>
          </li>
        ))}
      </ol>
      <Card>
        <CardContent className="p-5">
          {step === 0 && <DetailsStep onNext={() => go(1)} />}
          {step === 1 && <BrandStep onNext={() => go(2)} onBack={() => setStep(0)} />}
          {step === 2 && <DoctorsStep onNext={() => go(3)} onBack={() => setStep(1)} />}
          {step === 3 && <SchedulesStep onNext={() => go(4)} onBack={() => setStep(2)} />}
          {step === 4 && <InviteStep onNext={() => go(5)} onBack={() => setStep(3)} />}
          {step === 5 && <LinkStep onBack={() => setStep(4)} />}
        </CardContent>
      </Card>
    </div>
  )
}

const detailsSchema = z.object({
  name: z.string().min(3, 'Required'),
  phone: z.string().regex(/^\+?\d[\d\s-]{8,}$/, 'Enter a valid phone'),
  email: z.email('Enter a valid email'),
  address: z.string().min(5, 'Required'),
  city: z.string().min(2, 'Required'),
  about: z.string().optional(),
})

function DetailsStep({ onNext }: { onNext: () => void }) {
  const clinic = useClinic().data!
  const update = useUpdateClinic()
  const { register, handleSubmit, formState } = useForm<z.infer<typeof detailsSchema>>({
    resolver: zodResolver(detailsSchema),
    mode: 'onBlur',
    defaultValues: {
      name: clinic.name,
      phone: clinic.phone,
      email: clinic.email,
      address: clinic.address,
      city: clinic.city,
      about: clinic.about ?? '',
    },
  })
  const e = formState.errors
  return (
    <form
      className="grid gap-3"
      onSubmit={handleSubmit((v) => update.mutateAsync(v).then(onNext).catch(toastError))}
    >
      <h2 className="font-semibold">Clinic details</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Clinic name" htmlFor="c-name" error={e.name?.message}>
          <Input id="c-name" {...register('name')} />
        </Field>
        <Field label="Phone" htmlFor="c-phone" error={e.phone?.message}>
          <Input id="c-phone" {...register('phone')} />
        </Field>
        <Field label="Email" htmlFor="c-email" error={e.email?.message}>
          <Input id="c-email" type="email" {...register('email')} />
        </Field>
        <Field label="City" htmlFor="c-city" error={e.city?.message}>
          <Input id="c-city" {...register('city')} />
        </Field>
      </div>
      <Field label="Address" htmlFor="c-addr" error={e.address?.message}>
        <Input id="c-addr" {...register('address')} />
      </Field>
      <Field label="About (shown on your booking page)" htmlFor="c-about">
        <Textarea id="c-about" rows={2} {...register('about')} />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" loading={formState.isSubmitting}>
          Save and continue
        </Button>
      </div>
    </form>
  )
}

function BrandStep({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const clinic = useClinic().data!
  const update = useUpdateClinic()
  const [preview, setPreview] = useState<string | null>(
    clinic.logoFileId ? `/api/public/files/${clinic.logoFileId}` : null,
  )
  const [note, setNote] = useState(clinic.letterheadNote ?? '')
  const [busy, setBusy] = useState(false)
  return (
    <div className="grid gap-4">
      <h2 className="font-semibold">Logo and letterhead</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="grid gap-2">
          <FileDropzone
            multiple={false}
            accept={{ 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/svg+xml': ['.svg'] }}
            label={busy ? 'Uploading…' : 'Upload your logo'}
            onFiles={async ([f]) => {
              if (!f) return
              setBusy(true)
              try {
                const up = await uploadFile(f)
                await update.mutateAsync({ logoFileId: up.fileId })
                setPreview(URL.createObjectURL(f))
              } catch (err) {
                toastError(err)
              } finally {
                setBusy(false)
              }
            }}
          />
          <Field label="Letterhead line (timings, other info)" htmlFor="lh">
            <Input
              id="lh"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Mon–Sat 9 AM–1 PM, 5–9 PM"
            />
          </Field>
        </div>
        <div>
          <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Prescription header preview
          </div>
          <div className="rounded-md border bg-white p-4">
            <div className="flex items-center gap-3 border-b-2 border-primary pb-3">
              {preview ? (
                <img src={preview} alt="Clinic logo" className="size-12 object-contain" />
              ) : (
                <div className="flex size-12 items-center justify-center rounded bg-muted text-xs text-muted-foreground">
                  Logo
                </div>
              )}
              <div>
                <div className="font-semibold text-primary">{clinic.name}</div>
                <div className="text-xs text-muted-foreground">
                  {clinic.address}, {clinic.city} · {clinic.phone}
                </div>
                {note && <div className="text-xs text-muted-foreground">{note}</div>}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button
          loading={update.isPending}
          onClick={() => update.mutateAsync({ letterheadNote: note }).then(onNext).catch(toastError)}
        >
          Save and continue
        </Button>
      </div>
    </div>
  )
}

function DoctorsStep({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const doctors = useDoctors()
  const save = useSaveDoctor()
  const user = useStaffSession((s) => s.user)
  const qc = useQueryClient()
  const list = doctors.data ?? []
  return (
    <div className="grid gap-4">
      <h2 className="font-semibold">Doctors</h2>
      {list.length > 0 && (
        <div className="grid gap-2">
          {list.map((d) => (
            <div key={d.id} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
              <div>
                <div className="font-medium">{d.name}</div>
                <div className="text-xs text-muted-foreground">
                  {d.specialty} · Reg. {d.registrationNo}
                </div>
              </div>
              <Badge variant="success">Added</Badge>
            </div>
          ))}
        </div>
      )}
      <div className="rounded-lg border p-4">
        <div className="mb-3 text-sm font-medium">
          {list.length ? 'Add another doctor' : 'Add your first doctor'}
        </div>
        <DoctorForm
          allowIsMe={!user?.doctorId}
          submitLabel="Add doctor"
          onSubmit={async (d) => {
            try {
              await save.mutateAsync(d)
              toast.success(d.isMe ? 'You are set up as a doctor' : 'Doctor added. An invite email was sent.')
              if (d.isMe) {
                // Refresh my permissions (now includes clinical work).
                const me = await api<StaffUser>('/auth/me')
                useStaffSession.getState().setStaff(useStaffSession.getState().accessToken!, me)
                qc.invalidateQueries()
              }
            } catch (err) {
              toastError(err)
            }
          }}
        />
      </div>
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button disabled={!list.length} onClick={onNext}>
          Continue
        </Button>
      </div>
    </div>
  )
}

function SchedulesStep({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const doctors = useDoctors().data ?? []
  const [active, setActive] = useState(doctors[0]?.id)
  useEffect(() => {
    if (!active && doctors[0]) setActive(doctors[0].id)
  }, [doctors, active])
  return (
    <div className="grid gap-4">
      <div>
        <h2 className="font-semibold">Weekly schedules</h2>
        <p className="text-sm text-muted-foreground">
          We filled in a typical week. Adjust the hours, then save each doctor.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {doctors.map((d) => (
          <Button
            key={d.id}
            variant={d.id === active ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActive(d.id)}
          >
            {d.name}
          </Button>
        ))}
      </div>
      {active && <WeeklyScheduleEditor key={active} doctorId={active} />}
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onNext}>Continue</Button>
      </div>
    </div>
  )
}

function InviteStep({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const invite = useInviteStaff()
  const staff = useStaff()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const receptionists = staff.data?.filter((u) => u.role === 'receptionist') ?? []
  return (
    <div className="grid gap-4">
      <div>
        <h2 className="font-semibold">Invite your receptionist</h2>
        <p className="text-sm text-muted-foreground">
          They get an email to set a password. Receptionists see demographics and the queue, not clinical
          notes.
        </p>
      </div>
      {receptionists.map((r) => (
        <div key={r.id} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
          <span>
            {r.name} · {r.email}
          </span>
          <Badge variant={r.status === 'active' ? 'success' : 'warning'}>{r.status}</Badge>
        </div>
      ))}
      <form
        className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault()
          invite.mutate(
            { name, email, role: 'receptionist' },
            {
              onSuccess: () => {
                toast.success('Invite sent')
                setName('')
                setEmail('')
              },
              onError: toastError,
            },
          )
        }}
      >
        <Field label="Name" htmlFor="r-name">
          <Input id="r-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Email" htmlFor="r-email">
          <Input
            id="r-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>
        <Button type="submit" loading={invite.isPending}>
          Send invite
        </Button>
      </form>
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onNext}>{receptionists.length ? 'Continue' : 'Skip for now'}</Button>
      </div>
    </div>
  )
}

function LinkStep({ onBack }: { onBack: () => void }) {
  const clinic = useClinic().data!
  const update = useUpdateClinic()
  const nav = useNavigate()
  const url = `${location.origin}/c/${clinic.slug}`
  const [qr, setQr] = useState<string | null>(null)
  useEffect(() => {
    QRCode.toDataURL(url, { width: 220, margin: 1 }).then(setQr)
  }, [url])
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-2">
        <PartyPopper className="text-primary" />
        <h2 className="font-semibold">You’re ready to take bookings</h2>
      </div>
      <div className="grid items-center gap-4 md:grid-cols-[1fr_auto]">
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">
            Share this link on WhatsApp, Google Business Profile and Instagram. Print the QR for your
            reception desk.
          </p>
          <div className="flex gap-2">
            <Input readOnly value={url} aria-label="Booking link" />
            <Button
              variant="outline"
              onClick={() => navigator.clipboard.writeText(url).then(() => toast.success('Link copied'))}
            >
              <Copy /> Copy
            </Button>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <a href={url} target="_blank" rel="noreferrer">
                <ExternalLink /> Open booking page
              </a>
            </Button>
            {qr && (
              <Button variant="outline" asChild>
                <a href={qr} download={`${clinic.slug}-booking-qr.png`}>
                  <Download /> Download QR
                </a>
              </Button>
            )}
          </div>
        </div>
        {qr && (
          <img src={qr} alt="QR code for the booking page" className="size-44 rounded border bg-white p-2" />
        )}
      </div>
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button
          loading={update.isPending}
          onClick={() =>
            update.mutate(
              { onboardingStep: 6, onboardingDone: true },
              {
                onSuccess: () => {
                  toast.success('Clinic is live')
                  nav('/clinic')
                },
                onError: toastError,
              },
            )
          }
        >
          Finish setup
        </Button>
      </div>
    </div>
  )
}
