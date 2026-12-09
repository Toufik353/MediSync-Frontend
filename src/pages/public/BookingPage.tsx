import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Inbox,
  MapPin,
  Phone,
  ShieldCheck,
  Video,
  UserPlus,
} from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, friendlyMessage, toastError } from '@/shared/api/client'
import type { AppointmentWithRefs, Gender } from '@/shared/api/types'
import { env } from '@/shared/lib/env'
import { addDays, clinicDay, cn, downloadText, fmtDate, fmtDateTime, formatMoney } from '@/shared/lib/utils'
import { usePatientSession } from '@/shared/stores/session'
import { Badge, Button, Card, Checkbox, Field, Input, NativeSelect, Skeleton } from '@/shared/ui/primitives'
import { CodeInput, Countdown, ErrorState, SlotGrid } from '@/shared/ui/domain'
import { bookingApi, icsFor, type PublicDoctor } from '@/features/booking/api'
import { TestCheckout, type PayMethod } from '@/features/booking/TestCheckout'
import { usePageTitle, usePatientBootstrap } from '@/features/auth/session'

type Step = 'doctor' | 'slot' | 'phone' | 'otp' | 'details' | 'done'

/** FE-012: patients book and pay online in under 2 minutes. Mobile-first. */
export function BookingPage() {
  const { slug = '' } = useParams()
  usePageTitle('Book an appointment')
  usePatientBootstrap()
  const qc = useQueryClient()
  const info = useQuery({ queryKey: ['public', slug], queryFn: () => bookingApi.clinic(slug), retry: false })
  const session = usePatientSession()

  const [step, setStep] = useState<Step>('doctor')
  const [doctor, setDoctor] = useState<PublicDoctor | null>(null)
  const [type, setType] = useState<'clinic' | 'video'>('clinic')
  const [day, setDay] = useState(clinicDay())
  const [slot, setSlot] = useState<string | null>(null)
  const [hold, setHold] = useState<{ holdId: string; expiresAt: string } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [done, setDone] = useState<AppointmentWithRefs | null>(null)

  const slots = useQuery({
    queryKey: ['publicSlots', slug, doctor?.id, day, type, hold?.holdId],
    queryFn: () => bookingApi.slots(slug, doctor!.id, day, type, hold?.holdId),
    enabled: !!doctor && step === 'slot',
    staleTime: 0,
  })

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(clinicDay(), i)), [])

  const backToSlots = useCallback(
    (msg: string) => {
      setNotice(msg)
      setSlot(null)
      setHold(null)
      setStep('slot')
      qc.invalidateQueries({ queryKey: ['publicSlots'] })
    },
    [qc],
  )

  const pickSlot = async (start: string) => {
    setSlot(start)
    setNotice(null)
    try {
      const h = await bookingApi.hold(slug, {
        doctorId: doctor!.id,
        start,
        type,
        previousHoldId: hold?.holdId,
      })
      setHold(h)
      setStep(session.accessToken && session.clinicId === info.data?.clinic.id ? 'details' : 'phone')
    } catch (e) {
      if (e instanceof ApiError && e.code === 'SLOT_TAKEN') backToSlots(friendlyMessage(e))
      else toastError(e)
    }
  }

  if (info.isLoading)
    return (
      <div className="mx-auto max-w-lg p-4">
        <Skeleton className="h-32" />
        <Skeleton className="mt-3 h-64" />
      </div>
    )
  if (info.error)
    return (
      <div className="mx-auto max-w-lg p-4">
        <ErrorState message="We could not find this clinic. Check the link and try again." />
      </div>
    )
  const { clinic, doctors } = info.data!
  const fee = doctor ? (type === 'video' ? doctor.feeVideo : doctor.feeClinic) : 0

  return (
    <div className="patient-ui min-h-screen bg-background">
      <header className="bg-primary px-4 pb-6 pt-5 text-white">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          {clinic.logoFileId ? (
            <img
              src={`/api/public/files/${clinic.logoFileId}`}
              alt=""
              className="size-12 rounded-lg bg-white object-contain p-1"
            />
          ) : (
            <div className="flex size-12 items-center justify-center rounded-lg bg-white/15 text-lg font-semibold">
              {clinic.name[0]}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold">{clinic.name}</h1>
            <p className="flex items-center gap-1 truncate text-sm text-white/90">
              <MapPin className="size-3.5 shrink-0" /> {clinic.address}, {clinic.city}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto -mt-3 grid max-w-lg gap-3 px-3 pb-10">
        {hold && step !== 'done' && (
          <div
            className="sticky top-2 z-10 flex items-center justify-between rounded-lg border bg-surface px-3 py-2 text-sm shadow-sm"
            role="status"
          >
            <span className="flex items-center gap-1.5">
              <Clock className="size-4 text-primary" /> Slot held for you
            </span>
            <Countdown
              until={hold.expiresAt}
              onExpire={() => backToSlots('Your 10-minute hold ran out. Please pick a time again.')}
              className="font-semibold"
            />
          </div>
        )}

        {step === 'doctor' && (
          <Card className="p-4">
            {clinic.about && <p className="mb-3 text-sm text-muted-foreground">{clinic.about}</p>}
            <h2 className="mb-3 font-semibold">Choose a doctor</h2>
            <div className="grid gap-2">
              {doctors.map((d) => (
                <button
                  key={d.id}
                  onClick={() => {
                    setDoctor(d)
                    setStep('slot')
                  }}
                  className="cursor-pointer rounded-lg border p-3 text-left transition-colors hover:border-primary"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold">{d.name}</div>
                      <div className="text-sm text-muted-foreground">
                        {d.specialty} · {d.qualification}
                      </div>
                    </div>
                  </div>
                  {d.bio && <p className="mt-1.5 text-sm text-muted-foreground">{d.bio}</p>}
                  <div className="mt-2 flex gap-2 text-sm">
                    <Badge variant="muted">
                      <Building2 className="size-3" /> Clinic {formatMoney(d.feeClinic)}
                    </Badge>
                    <Badge variant="info">
                      <Video className="size-3" /> Video {formatMoney(d.feeVideo)}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Phone className="size-3.5" /> Prefer to call? {clinic.phone}
            </p>
          </Card>
        )}

        {step === 'slot' && doctor && (
          <Card className="grid gap-4 p-4">
            <BackButton onClick={() => (setStep('doctor'), setSlot(null))} label={doctor.name} />
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Consultation type">
              {(['clinic', 'video'] as const).map((t) => (
                <button
                  key={t}
                  role="radio"
                  aria-checked={type === t}
                  onClick={() => (setType(t), setSlot(null))}
                  className={cn(
                    'flex cursor-pointer flex-col items-start rounded-lg border p-3 text-left',
                    type === t && 'border-primary bg-primary-soft',
                  )}
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    {t === 'video' ? <Video className="size-4" /> : <Building2 className="size-4" />}{' '}
                    {t === 'video' ? 'Video call' : 'At the clinic'}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {formatMoney(t === 'video' ? doctor.feeVideo : doctor.feeClinic)}
                  </span>
                </button>
              ))}
            </div>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Date">
              {days.map((d) => (
                <button
                  key={d}
                  role="radio"
                  aria-checked={day === d}
                  onClick={() => (setDay(d), setSlot(null))}
                  className={cn(
                    'flex min-w-16 cursor-pointer flex-col items-center rounded-lg border px-2 py-2',
                    day === d && 'border-primary bg-primary text-white',
                  )}
                >
                  <span className="text-xs">
                    {d === clinicDay() ? 'Today' : fmtDate(`${d}T12:00:00+05:30`, { weekday: 'short' })}
                  </span>
                  <span className="text-lg font-semibold">
                    {fmtDate(`${d}T12:00:00+05:30`, { day: 'numeric' })}
                  </span>
                  <span className="text-xs">{fmtDate(`${d}T12:00:00+05:30`, { month: 'short' })}</span>
                </button>
              ))}
            </div>
            {notice && (
              <p role="alert" className="rounded-md bg-warning-soft p-2.5 text-sm text-warning">
                {notice}
              </p>
            )}
            <SlotGrid slots={slots.data} loading={slots.isLoading} value={slot} onChange={pickSlot} />
          </Card>
        )}

        {(step === 'phone' || step === 'otp') && (
          <PhoneStep
            slug={slug}
            step={step}
            onSent={() => setStep('otp')}
            onBack={() => setStep('slot')}
            onVerified={() => setStep('details')}
          />
        )}

        {step === 'details' && doctor && hold && slot && (
          <DetailsStep
            doctor={doctor}
            type={type}
            slot={slot}
            fee={fee}
            holdId={hold.holdId}
            clinicName={clinic.name}
            onBack={() => setStep('slot')}
            onSlotTaken={(m) => backToSlots(m)}
            onDone={(a) => {
              setDone(a)
              setHold(null)
              setStep('done')
            }}
          />
        )}

        {step === 'done' && done && <Confirmation a={done} clinic={clinic} />}
      </main>
    </div>
  )
}

function BackButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className="flex w-fit cursor-pointer items-center gap-1.5 text-sm font-medium text-primary"
    >
      <ArrowLeft className="size-4" /> {label}
    </button>
  )
}

function PhoneStep({
  slug,
  step,
  onSent,
  onVerified,
  onBack,
}: {
  slug: string
  step: 'phone' | 'otp'
  onSent: () => void
  onVerified: () => void
  onBack: () => void
}) {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resendIn, setResendIn] = useState(0)
  const setPatient = usePatientSession((s) => s.setPatient)
  const e164 = `+91${phone.replace(/\D/g, '').slice(-10)}`
  useEffect(() => {
    if (resendIn <= 0) return
    const t = setTimeout(() => setResendIn(resendIn - 1), 1000)
    return () => clearTimeout(t)
  }, [resendIn])

  const send = async () => {
    setBusy(true)
    setError(null)
    try {
      await bookingApi.sendOtp(e164, slug)
      setResendIn(30)
      onSent()
    } catch (e) {
      setError(friendlyMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const verify = async () => {
    setBusy(true)
    setError(null)
    try {
      setPatient(await bookingApi.verifyOtp(e164, slug, code))
      onVerified()
    } catch (e) {
      setError(friendlyMessage(e))
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="grid gap-4 p-4">
      <BackButton onClick={onBack} label="Change time" />
      {step === 'phone' ? (
        <form className="grid gap-3" onSubmit={(e) => (e.preventDefault(), void send())}>
          <h2 className="font-semibold">Your mobile number</h2>
          <p className="text-sm text-muted-foreground">
            We’ll send a 6-digit code on WhatsApp to confirm it’s you.
          </p>
          <div className="flex">
            <span className="flex items-center rounded-l-md border border-r-0 bg-muted px-3 text-sm">
              +91
            </span>
            <Input
              inputMode="numeric"
              autoComplete="tel-national"
              autoFocus
              className="h-11 rounded-l-none text-base"
              placeholder="98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, ''))}
              aria-label="Mobile number"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button size="lg" type="submit" loading={busy} disabled={phone.replace(/\D/g, '').length !== 10}>
            Send code
          </Button>
        </form>
      ) : (
        <form className="grid gap-3" onSubmit={(e) => (e.preventDefault(), void verify())}>
          <h2 className="font-semibold">Enter the code</h2>
          <p className="text-sm text-muted-foreground">Sent to {e164.replace('+91', '+91 ')} on WhatsApp.</p>
          <CodeInput value={code} onChange={setCode} autoFocus />
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button size="lg" type="submit" loading={busy} disabled={code.length !== 6}>
            Verify
          </Button>
          <Button type="button" variant="ghost" disabled={resendIn > 0 || busy} onClick={send}>
            {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
          </Button>
          {env.VITE_USE_MOCKS && (
            <a
              href="/dev/inbox"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-md bg-info-soft p-2 text-xs text-info"
            >
              <Inbox className="size-3.5" /> Demo: read the code in the Message Inbox (sign in there as Admin)
            </a>
          )}
        </form>
      )}
    </Card>
  )
}

function DetailsStep({
  doctor,
  type,
  slot,
  fee,
  holdId,
  clinicName,
  onBack,
  onDone,
  onSlotTaken,
}: {
  doctor: PublicDoctor
  type: 'clinic' | 'video'
  slot: string
  fee: number
  holdId: string
  clinicName: string
  onBack: () => void
  onDone: (a: AppointmentWithRefs) => void
  onSlotTaken: (msg: string) => void
}) {
  const patients = usePatientSession((s) => s.patients)
  const [who, setWho] = useState<string>(patients[0]?.id ?? 'new')
  const [np, setNp] = useState<{ name: string; dob: string; gender: Gender; email: string }>({
    name: '',
    dob: '',
    gender: 'female',
    email: '',
  })
  const [reason, setReason] = useState('')
  const [consent, setConsent] = useState(false)
  const [order, setOrder] = useState<{ appointmentId: string; orderId: string; amount: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [paying, setPaying] = useState(false)

  const valid = (who !== 'new' || (np.name.trim().length > 1 && np.dob)) && (type === 'clinic' || consent)

  const proceed = async () => {
    setBusy(true)
    try {
      if (!order) {
        const r = await bookingApi.book({
          holdId,
          patientId: who === 'new' ? undefined : who,
          newPatient:
            who === 'new'
              ? { name: np.name.trim(), dob: np.dob, gender: np.gender, email: np.email || undefined }
              : undefined,
          consent: type === 'video' ? consent : undefined,
          reason: reason || undefined,
        })
        setOrder({ appointmentId: r.appointment.id, orderId: r.order.orderId, amount: r.order.amount })
      }
      setPaying(true)
    } catch (e) {
      if (e instanceof ApiError && (e.code === 'SLOT_TAKEN' || e.code === 'HOLD_EXPIRED'))
        onSlotTaken(friendlyMessage(e))
      else toastError(e)
    } finally {
      setBusy(false)
    }
  }

  const pay = async (outcome: 'success' | 'failure', method: PayMethod) => {
    if (!order) return
    setBusy(true)
    try {
      const a = await bookingApi.pay(order.appointmentId, { orderId: order.orderId, outcome, method })
      setPaying(false)
      onDone(a)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'SLOT_TAKEN') {
        setPaying(false)
        onSlotTaken(friendlyMessage(e))
      } else toast.error(e instanceof ApiError ? e.message : friendlyMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="grid gap-4 p-4">
      <BackButton onClick={onBack} label="Change time" />
      <div className="rounded-lg bg-muted p-3 text-sm">
        <div className="font-medium">{doctor.name}</div>
        <div className="text-muted-foreground">
          {fmtDateTime(slot)} · {type === 'video' ? 'Video call' : 'At the clinic'} · {formatMoney(fee)}
        </div>
      </div>

      <div className="grid gap-2">
        <h2 className="font-semibold">Who is the appointment for?</h2>
        {patients.map((p) => (
          <label
            key={p.id}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-lg border p-3',
              who === p.id && 'border-primary bg-primary-soft',
            )}
          >
            <input
              type="radio"
              name="who"
              className="accent-primary"
              checked={who === p.id}
              onChange={() => setWho(p.id)}
            />
            <span>
              <span className="block font-medium">{p.name}</span>
              <span className="text-sm text-muted-foreground">
                {p.ageYears != null ? `${p.ageYears} years` : ''}
              </span>
            </span>
          </label>
        ))}
        <label
          className={cn(
            'flex cursor-pointer items-center gap-3 rounded-lg border p-3',
            who === 'new' && 'border-primary bg-primary-soft',
          )}
        >
          <input
            type="radio"
            name="who"
            className="accent-primary"
            checked={who === 'new'}
            onChange={() => setWho('new')}
          />
          <UserPlus className="size-4" />{' '}
          {patients.length ? 'Someone else (family member)' : 'Enter patient details'}
        </label>
      </div>

      {who === 'new' && (
        <div className="grid gap-3">
          <Field label="Patient’s full name" htmlFor="bk-name">
            <Input
              id="bk-name"
              className="h-11"
              autoComplete="name"
              value={np.name}
              onChange={(e) => setNp({ ...np, name: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date of birth" htmlFor="bk-dob">
              <Input
                id="bk-dob"
                className="h-11"
                type="date"
                max={clinicDay()}
                value={np.dob}
                onChange={(e) => setNp({ ...np, dob: e.target.value })}
              />
            </Field>
            <Field label="Gender" htmlFor="bk-g">
              <NativeSelect
                id="bk-g"
                className="h-11"
                value={np.gender}
                onChange={(e) => setNp({ ...np, gender: e.target.value as Gender })}
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </NativeSelect>
            </Field>
          </div>
          <Field label="Email (optional, for the prescription)" htmlFor="bk-email">
            <Input
              id="bk-email"
              className="h-11"
              type="email"
              autoComplete="email"
              value={np.email}
              onChange={(e) => setNp({ ...np, email: e.target.value })}
            />
          </Field>
        </div>
      )}
      <Field label="Reason for visit (optional)" htmlFor="bk-reason">
        <Input
          id="bk-reason"
          className="h-11"
          autoComplete="off"
          placeholder="e.g. fever for 2 days"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>

      {type === 'video' && (
        <label className="flex gap-3 rounded-lg border p-3 text-sm">
          <Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
          <span>
            I consent to a video consultation with {doctor.name} at {clinicName}, as per the Telemedicine
            Practice Guidelines 2020. I understand the doctor may ask me to visit in person if needed.
          </span>
        </label>
      )}

      <Button size="lg" onClick={proceed} loading={busy && !paying} disabled={!valid}>
        Continue to pay {formatMoney(fee)}
      </Button>
      <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5" /> Your details are only shared with this clinic.
      </p>
      <TestCheckout
        open={paying}
        amount={order?.amount ?? fee}
        description={`${doctor.name} · ${fmtDateTime(slot)}`}
        busy={busy}
        onClose={() => setPaying(false)}
        onResult={pay}
      />
    </Card>
  )
}

function Confirmation({
  a,
  clinic,
}: {
  a: AppointmentWithRefs
  clinic: { slug: string; name: string; address: string; city: string }
}) {
  const ics = icsFor(a, clinic.name, `${clinic.address}, ${clinic.city}`)
  return (
    <Card className="grid gap-4 p-5 text-center">
      <CheckCircle2 className="mx-auto size-12 text-success" />
      <div>
        <h2 className="text-xl font-semibold">Appointment confirmed</h2>
        <p className="text-sm text-muted-foreground">A confirmation was sent on WhatsApp.</p>
      </div>
      <div className="rounded-lg bg-muted p-3 text-left text-sm">
        <div className="font-medium">{a.doctor.name}</div>
        <div>{fmtDateTime(a.start)}</div>
        <div className="text-muted-foreground">
          {a.type === 'video'
            ? 'Video call. Join from your patient portal up to 15 minutes before.'
            : `${clinic.address}, ${clinic.city}`}
        </div>
        <div className="mt-1 text-muted-foreground">Paid {formatMoney(a.fee)}</div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => downloadText('appointment.ics', ics.text, 'text/calendar')}>
          <CalendarPlus /> Add to calendar
        </Button>
        <Button variant="outline" asChild>
          <a href={ics.google} target="_blank" rel="noreferrer">
            Google Calendar
          </a>
        </Button>
      </div>
      <Button asChild size="lg">
        <Link to="/me">Go to my appointments</Link>
      </Button>
      <Link to={`/c/${clinic.slug}/manage/${a.id}`} className="text-sm text-primary hover:underline">
        Reschedule or cancel
      </Link>
    </Card>
  )
}
