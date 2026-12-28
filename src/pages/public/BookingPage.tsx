import { lazy, Suspense, useCallback, useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Clock, MapPin, Phone, Video } from 'lucide-react'
import { ApiError, friendlyMessage, toastError } from '@/shared/api/client'
import type { AppointmentWithRefs } from '@/shared/api/types'
import { addDays, clinicDay, cn, formatMoney } from '@/shared/lib/utils'
import { usePatientSession } from '@/shared/stores/session'
import { Badge, Card, Skeleton } from '@/shared/ui/primitives'
import { Countdown, DayStrip, ErrorState, SlotGrid } from '@/shared/ui/domain'
import { NextFreeButton } from '@/features/schedule/dayPicking'
import { bookingApi, type PublicDoctor } from '@/features/booking/api'
import { chatApi } from '@/features/chat/api'
import { BackButton } from '@/features/booking/BackButton'
import { PhoneStep } from '@/features/booking/PhoneStep'
import { DetailsStep } from '@/features/booking/DetailsStep'
import { BookingConfirmation } from '@/features/booking/BookingConfirmation'
import { usePageTitle, usePatientBootstrap } from '@/features/auth/session'

const ChatWidget = lazy(() =>
  import('@/features/chat/ChatWidget').then((m) => ({ default: m.ChatWidget })),
)

type Step = 'doctor' | 'slot' | 'phone' | 'otp' | 'details' | 'done'

/** FE-012: patients book and pay online in under 2 minutes. Mobile-first. */
export function BookingPage() {
  const { slug = '' } = useParams()
  usePageTitle('Book an appointment')
  usePatientBootstrap()
  const qc = useQueryClient()
  const info = useQuery({ queryKey: ['public', slug], queryFn: () => bookingApi.clinic(slug), retry: false })
  const chatConfig = useQuery({
    queryKey: ['publicChatConfig', slug],
    queryFn: () => chatApi.config(slug),
    enabled: !!info.data,
    retry: false,
  })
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

  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(clinicDay(), i)), [])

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
            <DayStrip days={days} value={day} onChange={(d) => (setDay(d), setSlot(null))} />
            {notice && (
              <p role="alert" className="rounded-md bg-warning-soft p-2.5 text-sm text-warning">
                {notice}
              </p>
            )}
            <SlotGrid
              slots={slots.data}
              loading={slots.isLoading}
              value={slot}
              onChange={pickSlot}
              emptyAction={
                <NextFreeButton
                  doctorId={doctor.id}
                  from={day}
                  type={type}
                  onFound={(d) => (setDay(d), setSlot(null))}
                />
              }
            />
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

        {step === 'done' && done && <BookingConfirmation a={done} clinic={clinic} />}
      </main>
      {chatConfig.data?.enabled && (
        <Suspense fallback={null}>
          <ChatWidget
            clinicSlug={clinic.slug}
            clinicName={clinic.name}
            mode="public"
            onBookAction={(action) => {
              const target = doctors.find((d) => d.id === action.doctorId)
              if (!target) return
              setDoctor(target)
              setType(action.type)
              setDay(action.day)
              setStep('slot')
            }}
          />
        </Suspense>
      )}
    </div>
  )
}
