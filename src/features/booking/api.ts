import { api } from '@/shared/api/client'
import type { AppointmentWithRefs, Gender, PatientSession, Slot } from '@/shared/api/types'

export interface PublicDoctor {
  id: string
  name: string
  specialty: string
  qualification: string
  feeClinic: number
  feeVideo: number
  bio?: string
  color: string
  slotMinutes: number
}

export interface PublicClinic {
  clinic: {
    id: string
    slug: string
    name: string
    address: string
    city: string
    phone: string
    about?: string
    logoFileId?: string | null
    letterheadNote?: string
  }
  doctors: PublicDoctor[]
}

export const bookingApi = {
  clinic: (slug: string) => api<PublicClinic>(`/public/clinics/${slug}`, { auth: 'none' }),
  slots: (slug: string, doctorId: string, day: string, type: 'clinic' | 'video', holdId?: string) =>
    api<Slot[]>(`/public/clinics/${slug}/slots`, { auth: 'none', query: { doctorId, day, type, holdId } }),
  hold: (
    slug: string,
    b: { doctorId: string; start: string; type: 'clinic' | 'video'; previousHoldId?: string },
  ) =>
    api<{ holdId: string; expiresAt: string }>(`/public/clinics/${slug}/holds`, {
      method: 'POST',
      body: b,
      auth: 'none',
    }),
  sendOtp: (phone: string, clinicSlug: string) =>
    api('/patient/auth/otp', { method: 'POST', body: { phone, clinicSlug }, auth: 'none' }),
  verifyOtp: (phone: string, clinicSlug: string, code: string) =>
    api<PatientSession>('/patient/auth/verify', {
      method: 'POST',
      body: { phone, clinicSlug, code },
      auth: 'none',
    }),
  book: (b: {
    holdId: string
    patientId?: string
    newPatient?: { name: string; dob?: string; gender: Gender; email?: string }
    consent?: boolean
    reason?: string
  }) =>
    api<{ appointment: AppointmentWithRefs; order: { orderId: string; amount: number; currency: string } }>(
      '/patient/bookings',
      { method: 'POST', body: b, auth: 'patient' },
    ),
  createOrder: (appointmentId: string) =>
    api<{ orderId: string; amount: number; currency: string }>(
      `/patient/bookings/${appointmentId}/order`,
      { method: 'POST', auth: 'patient' },
    ),
  verifyPayment: (
    appointmentId: string,
    b: {
      razorpay_order_id: string
      razorpay_payment_id: string
      razorpay_signature: string
    },
  ) =>
    api<{
      receiptNo: string | null
      appointmentStatus: string
      paymentStatus: string
    }>(`/patient/bookings/${appointmentId}/verify`, {
      method: 'POST',
      body: b,
      auth: 'patient',
    }),
  pay: (
    appointmentId: string,
    b: { orderId: string; outcome: 'success' | 'failure'; method: 'upi' | 'card' | 'netbanking' },
  ) =>
    api<AppointmentWithRefs>(`/patient/bookings/${appointmentId}/pay`, {
      method: 'POST',
      body: b,
      auth: 'patient',
    }),
}

/** Add-to-calendar: an .ics file plus a Google Calendar link. No patient name in the event text. */
export function icsFor(a: AppointmentWithRefs, clinicName: string, address: string) {
  const f = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const text = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MediSync//EN',
    'BEGIN:VEVENT',
    `UID:${a.id}@medisync`,
    `DTSTAMP:${f(new Date().toISOString())}`,
    `DTSTART:${f(a.start)}`,
    `DTEND:${f(a.end)}`,
    `SUMMARY:${a.type === 'video' ? 'Video consultation' : 'Appointment'} – ${a.doctor.name}`,
    `LOCATION:${a.type === 'video' ? 'Online (join from the patient portal)' : `${clinicName}, ${address}`}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  const google = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`Appointment – ${a.doctor.name}`)}&dates=${f(a.start)}/${f(a.end)}&location=${encodeURIComponent(a.type === 'video' ? 'Online' : clinicName)}`
  return { text, google }
}
