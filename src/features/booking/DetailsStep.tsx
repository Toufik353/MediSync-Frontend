import { useState } from 'react'
import { ShieldCheck, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, friendlyMessage, toastError } from '@/shared/api/client'
import type { AppointmentWithRefs, Gender } from '@/shared/api/types'
import { clinicDay, cn, fmtDateTime, formatMoney } from '@/shared/lib/utils'
import { usePatientSession } from '@/shared/stores/session'
import { Button, Card, Checkbox, Field, Input, NativeSelect } from '@/shared/ui/primitives'
import { bookingApi, type PublicDoctor } from './api'
import { BackButton } from './BackButton'
import { env } from '@/shared/lib/env'
import { TestCheckout, type PayMethod } from './TestCheckout'
import { openRazorpayCheckout } from './razorpay'

export function DetailsStep({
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
  const [bookedAppt, setBookedAppt] = useState<AppointmentWithRefs | null>(null)
  const [busy, setBusy] = useState(false)
  const [paying, setPaying] = useState(false)

  const valid = (who !== 'new' || (np.name.trim().length > 1 && np.dob)) && (type === 'clinic' || consent)

  const proceed = async () => {
    setBusy(true)
    try {
      let currentOrder = order
      let currentAppt = bookedAppt
      if (!currentOrder) {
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
        currentAppt = r.appointment
        currentOrder = { appointmentId: r.appointment.id, orderId: r.order.orderId, amount: r.order.amount }
        setBookedAppt(currentAppt)
        setOrder(currentOrder)
      }

      if (!env.VITE_USE_MOCKS && env.VITE_RAZORPAY_KEY_ID && currentAppt) {
        const rzpOrder = currentOrder.orderId.startsWith('order_')
          ? currentOrder
          : {
              ...currentOrder,
              ...(await bookingApi.createOrder(currentOrder.appointmentId)),
            }
        setOrder(rzpOrder)
        const opened = await openRazorpayCheckout({
          key: env.VITE_RAZORPAY_KEY_ID,
          amount: rzpOrder.amount,
          currency: 'INR',
          name: 'MediSync Clinic',
          description: `${doctor.name} · ${fmtDateTime(slot)}`,
          order_id: rzpOrder.orderId,
          theme: { color: '#0f766e' },
          handler: async (resp) => {
            setBusy(true)
            try {
              await bookingApi.verifyPayment(rzpOrder.appointmentId, resp)
              onDone({ ...currentAppt, status: 'booked', paymentStatus: 'paid' })
            } catch (err) {
              toast.error(err instanceof ApiError ? err.message : friendlyMessage(err))
            } finally {
              setBusy(false)
            }
          },
          modal: { ondismiss: () => setBusy(false) },
        })
        if (!opened) {
          toast.error('Could not load Razorpay Checkout. Please check your connection and try again.')
        }
        return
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
