import { http, HttpResponse } from 'msw'
import { tx } from '../db'
import { newId, type Db } from '../seed'
import {
  API,
  PATIENT_COOKIE,
  changed,
  clearCookie,
  fail,
  getCookie,
  issueSession,
  latency,
  notify,
  otpCode,
  patientsForPhone,
  requirePatient,
  requireStaff,
  rotateFromCookie,
  slotsFor,
  withRefs,
} from '../helpers'
import { createPatient } from './appointments'
import { rxDocument } from './records'
import type { Appointment, Attachment, Gender } from '@/shared/api/types'
import { clinicDay, fmtDateTime, formatMoney } from '@/shared/lib/utils'

const HOLD_MS = 10 * 60_000
const JOIN_EARLY_MS = 15 * 60_000

function clinicBySlug(db: Db, slug: string) {
  const c = db.clinics.find((x) => x.slug === slug)
  if (!c || !c.onboardingDone) fail(404, 'NOT_FOUND', 'Clinic not found')
  return c
}

function refundFor(db: Db, a: Appointment) {
  const c = db.clinics.find((x) => x.id === a.clinicId)!
  const hoursLeft = (new Date(a.start).getTime() - Date.now()) / 3600_000
  const pct =
    hoursLeft >= c.settings.cancellationWindowHours
      ? c.settings.refundPercentOutsideWindow
      : c.settings.refundPercentInsideWindow
  const amount = a.paymentStatus === 'paid' ? Math.round((a.fee * pct) / 100) : 0
  return {
    amount,
    percent: pct,
    windowHours: c.settings.cancellationWindowHours,
    hoursLeft: Math.max(0, Math.round(hoursLeft * 10) / 10),
  }
}

function myAppointment(db: Db, phone: string, clinicId: string, id: string) {
  const a = db.appointments.find((x) => x.id === id && x.clinicId === clinicId)
  if (!a) fail(404, 'NOT_FOUND', 'Appointment not found')
  const p = db.patients.find((x) => x.id === a.patientId)!
  if (p.phone !== phone) fail(404, 'NOT_FOUND', 'Appointment not found')
  return a
}

function sessionPayload(db: Db, phone: string, clinicId: string, token: string, activePatientId?: string) {
  const patients = patientsForPhone(db, clinicId, phone)
  return {
    accessToken: token,
    phone,
    clinicId,
    patients,
    activePatientId: activePatientId ?? patients[0]?.id ?? '',
  }
}

export const patientHandlers = [
  // ---- Public booking page ----
  http.get(`${API}/public/clinics/:slug`, ({ params }) =>
    tx((db) => {
      const c = clinicBySlug(db, String(params.slug))
      return HttpResponse.json({
        clinic: {
          id: c.id,
          slug: c.slug,
          name: c.name,
          address: c.address,
          city: c.city,
          phone: c.phone,
          about: c.about,
          logoFileId: c.logoFileId,
          letterheadNote: c.letterheadNote,
        },
        doctors: db.doctors
          .filter((d) => d.clinicId === c.id && d.active)
          .map(({ id, name, specialty, qualification, feeClinic, feeVideo, bio, color, slotMinutes }) => ({
            id,
            name,
            specialty,
            qualification,
            feeClinic,
            feeVideo,
            bio,
            color,
            slotMinutes,
          })),
      })
    }),
  ),

  http.get(`${API}/public/clinics/:slug/slots`, ({ request, params }) =>
    tx((db) => {
      const c = clinicBySlug(db, String(params.slug))
      const url = new URL(request.url)
      const doctorId = url.searchParams.get('doctorId')!
      if (!db.doctors.some((d) => d.id === doctorId && d.clinicId === c.id))
        fail(404, 'NOT_FOUND', 'Doctor not found')
      return HttpResponse.json(
        slotsFor(
          db,
          doctorId,
          url.searchParams.get('day') ?? clinicDay(),
          (url.searchParams.get('type') as 'clinic' | 'video') ?? 'clinic',
          url.searchParams.get('holdId') ?? undefined,
        ),
      )
    }),
  ),

  http.post(`${API}/public/clinics/:slug/holds`, async ({ request, params }) => {
    await latency()
    const body = (await request.json()) as {
      doctorId: string
      start: string
      type: 'clinic' | 'video'
      previousHoldId?: string
    }
    return tx((db) => {
      const c = clinicBySlug(db, String(params.slug))
      if (body.previousHoldId) db.holds = db.holds.filter((h) => h.id !== body.previousHoldId)
      db.holds = db.holds.filter((h) => h.expiresAt > Date.now())
      const slot = slotsFor(db, body.doctorId, clinicDay(body.start), body.type).find(
        (s) => s.start === body.start,
      )
      if (!slot?.available) fail(409, 'SLOT_TAKEN', 'Slot taken')
      const hold = {
        id: newId('hold'),
        clinicId: c.id,
        doctorId: body.doctorId,
        start: slot.start,
        end: slot.end,
        type: body.type,
        expiresAt: Date.now() + HOLD_MS,
      }
      db.holds.push(hold)
      return HttpResponse.json({ holdId: hold.id, expiresAt: new Date(hold.expiresAt).toISOString() })
    })
  }),

  // ---- Patient OTP auth ----
  http.post(`${API}/patient/auth/otp`, async ({ request }) => {
    await latency()
    const { phone, clinicSlug } = (await request.json()) as { phone: string; clinicSlug: string }
    if (!/^\+91[6-9]\d{9}$/.test(phone))
      fail(400, 'VALIDATION', 'Enter a valid Indian mobile number', {
        phone: 'Enter a valid 10-digit mobile number',
      })
    return tx((db) => {
      const c = clinicBySlug(db, clinicSlug)
      const code = otpCode()
      db.otps = db.otps.filter((o) => o.phone !== phone)
      db.otps.push({ phone, code, exp: Date.now() + 5 * 60_000, attempts: 0 })
      notify(db, {
        clinicId: c.id,
        channel: 'whatsapp',
        recipient: phone,
        template: 'login_otp',
        text: `${code} is your ${c.name} verification code. It expires in 5 minutes. Do not share it.`,
        otp: code,
      })
      return new HttpResponse(null, { status: 204 })
    })
  }),

  http.post(`${API}/patient/auth/verify`, async ({ request }) => {
    await latency()
    const { phone, clinicSlug, code } = (await request.json()) as {
      phone: string
      clinicSlug: string
      code: string
    }
    return tx((db) => {
      const c = clinicBySlug(db, clinicSlug)
      const o = db.otps.find((x) => x.phone === phone)
      if (!o || o.exp < Date.now()) fail(400, 'OTP_EXPIRED', 'Code expired')
      if (o.attempts >= 5) fail(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts')
      if (o.code !== code) {
        o.attempts++
        fail(400, 'INVALID_OTP', 'Wrong code')
      }
      db.otps = db.otps.filter((x) => x !== o)
      const token = issueSession(db, 'patient', { phone, clinicId: c.id })
      return HttpResponse.json(sessionPayload(db, phone, c.id, token))
    })
  }),

  http.post(`${API}/patient/auth/refresh`, async () =>
    tx((db) => {
      const s = rotateFromCookie(db, 'patient')
      if (!s) fail(401, 'UNAUTHENTICATED', 'No session')
      return HttpResponse.json(sessionPayload(db, s.phone!, s.clinicId!, s.token))
    }),
  ),

  http.post(`${API}/patient/auth/logout`, () => {
    const rt = getCookie(PATIENT_COOKIE)
    tx((db) => {
      db.sessions = db.sessions.filter((s) => s.refresh !== rt)
    })
    clearCookie(PATIENT_COOKIE)
    return new HttpResponse(null, { status: 204 })
  }),

  http.get(`${API}/patient/me`, ({ request }) =>
    tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const c = db.clinics.find((x) => x.id === clinicId)!
      return HttpResponse.json({
        patients: patientsForPhone(db, clinicId, phone),
        clinic: { name: c.name, slug: c.slug, phone: c.phone },
      })
    }),
  ),

  http.post(`${API}/patient/family`, async ({ request }) => {
    await latency()
    const body = (await request.json()) as { name: string; dob?: string; gender: Gender }
    return tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      return HttpResponse.json(createPatient(db, clinicId, { ...body, phone }))
    })
  }),

  // ---- Booking ----
  http.post(`${API}/patient/bookings`, async ({ request }) => {
    await latency()
    const body = (await request.json()) as {
      holdId: string
      patientId?: string
      newPatient?: { name: string; dob?: string; gender: Gender; email?: string }
      consent?: boolean
      reason?: string
    }
    return tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const hold = db.holds.find((h) => h.id === body.holdId && h.clinicId === clinicId)
      if (!hold || hold.expiresAt < Date.now()) fail(410, 'HOLD_EXPIRED', 'Hold expired')
      if (hold.type === 'video' && !body.consent)
        fail(400, 'VALIDATION', 'Consent is required for video consultations')
      let patient = body.patientId
        ? db.patients.find((p) => p.id === body.patientId && p.phone === phone && p.clinicId === clinicId)
        : undefined
      if (!patient && body.newPatient) patient = createPatient(db, clinicId, { ...body.newPatient, phone })
      if (!patient) fail(400, 'VALIDATION', 'Patient details required')
      const doc = db.doctors.find((d) => d.id === hold.doctorId)!
      const appt: Appointment = {
        id: newId('apt'),
        clinicId,
        doctorId: doc.id,
        patientId: patient.id,
        start: hold.start,
        end: hold.end,
        type: hold.type,
        status: 'booked',
        source: 'online',
        paymentStatus: 'unpaid',
        fee: hold.type === 'video' ? doc.feeVideo : doc.feeClinic,
        consentAt: body.consent ? new Date().toISOString() : null,
        reason: body.reason,
        createdAt: new Date().toISOString(),
      }
      // The slot stays reserved by the pending appointment; the hold is consumed.
      db.appointments.push({ ...appt, status: 'cancelled' }) // invisible until paid
      db.holds = db.holds.filter((h) => h.id !== hold.id)
      const order = {
        id: `order_TEST${Math.random().toString(36).slice(2, 10)}`,
        appointmentId: appt.id,
        amount: appt.fee,
        status: 'created' as const,
      }
      db.orders.push(order)
      // Keep the slot reserved for the payment window by re-adding a hold tied to the order.
      db.holds.push({ ...hold, id: `hold_${order.id}`, expiresAt: Date.now() + HOLD_MS })
      return HttpResponse.json({
        appointment: withRefs(db, appt.id),
        order: { orderId: order.id, amount: order.amount, currency: 'INR' },
      })
    })
  }),

  /** Simulated Razorpay test-mode outcome; a real backend verifies the payment signature instead. */
  http.post(`${API}/patient/bookings/:appointmentId/pay`, async ({ request, params }) => {
    await latency()
    const body = (await request.json()) as {
      orderId: string
      outcome: 'success' | 'failure'
      method: 'upi' | 'card' | 'netbanking'
    }
    return tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const order = db.orders.find((o) => o.id === body.orderId && o.appointmentId === params.appointmentId)
      if (!order) fail(404, 'NOT_FOUND', 'Order not found')
      const a = db.appointments.find((x) => x.id === order.appointmentId)!
      if (body.outcome === 'failure') {
        order.status = 'failed'
        fail(402, 'PAYMENT_FAILED', 'Payment failed. No money was taken. You can try again.')
      }
      const otherBooking = db.appointments.find(
        (x) => x.id !== a.id && x.doctorId === a.doctorId && x.start === a.start && x.status !== 'cancelled',
      )
      if (otherBooking) fail(409, 'SLOT_TAKEN', 'Slot taken')
      order.status = 'paid'
      a.status = 'booked'
      a.paymentStatus = 'paid'
      db.holds = db.holds.filter((h) => h.id !== `hold_${order.id}`)
      db.payments.push({
        id: newId('pay'),
        clinicId,
        appointmentId: a.id,
        patientId: a.patientId,
        amount: order.amount,
        method: body.method,
        status: 'captured',
        refundStatus: 'none',
        refundedAmount: 0,
        gatewayRef: `pay_TEST${Math.random().toString(36).slice(2, 10)}`,
        createdAt: new Date().toISOString(),
      })
      const doc = db.doctors.find((d) => d.id === a.doctorId)!
      const clinic = db.clinics.find((c) => c.id === clinicId)!
      const p = db.patients.find((x) => x.id === a.patientId)!
      notify(db, {
        clinicId,
        channel: 'whatsapp',
        recipient: phone,
        template: 'booking_confirmed',
        text: `Booked: ${p.name} with ${doc.name}, ${fmtDateTime(a.start)} (${a.type}). Paid ${formatMoney(a.fee)}. ${a.type === 'video' ? `Join from ${location.origin}/me` : `Address: ${clinic.address}, ${clinic.city}`}. Manage: ${location.origin}/c/${clinic.slug}/manage/${a.id}`,
      })
      changed(clinicId, a.id)
      return HttpResponse.json(withRefs(db, a.id))
    })
  }),

  // ---- Portal ----
  http.get(`${API}/patient/appointments`, ({ request }) =>
    tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const ids = new Set(patientsForPhone(db, clinicId, phone).map((p) => p.id))
      const pending = new Set(db.orders.filter((o) => o.status !== 'paid').map((o) => o.appointmentId))
      return HttpResponse.json(
        db.appointments
          .filter((a) => ids.has(a.patientId) && a.clinicId === clinicId && !pending.has(a.id))
          .sort((a, b) => b.start.localeCompare(a.start))
          .map((a) => ({
            ...withRefs(db, a.id),
            joinOpensAt: new Date(new Date(a.start).getTime() - JOIN_EARLY_MS).toISOString(),
          })),
      )
    }),
  ),

  http.get(`${API}/patient/appointments/:id`, ({ request, params }) =>
    tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const a = myAppointment(db, phone, clinicId, String(params.id))
      return HttpResponse.json({
        ...withRefs(db, a.id),
        refund: refundFor(db, a),
        slug: db.clinics.find((c) => c.id === clinicId)!.slug,
      })
    }),
  ),

  http.post(`${API}/patient/appointments/:id/cancel`, async ({ request, params }) => {
    await latency()
    return tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const a = myAppointment(db, phone, clinicId, String(params.id))
      if (a.status !== 'booked') fail(400, 'VALIDATION', 'This appointment can no longer be cancelled')
      const refund = refundFor(db, a)
      a.status = 'cancelled'
      if (refund.amount > 0) {
        const pay = db.payments.find((p) => p.appointmentId === a.id && p.status === 'captured')
        if (pay) {
          pay.refundedAmount = refund.amount
          pay.refundStatus = refund.amount >= pay.amount ? 'full' : 'partial'
        }
        a.paymentStatus = refund.amount >= a.fee ? 'refunded' : 'partially_refunded'
      }
      notify(db, {
        clinicId,
        channel: 'whatsapp',
        recipient: phone,
        template: 'booking_cancelled',
        text: `Your appointment on ${fmtDateTime(a.start)} is cancelled. Refund: ${formatMoney(refund.amount)} (5–7 working days).`,
      })
      changed(clinicId, a.id)
      return HttpResponse.json({ appointment: withRefs(db, a.id), refund })
    })
  }),

  http.post(`${API}/patient/appointments/:id/reschedule`, async ({ request, params }) => {
    await latency()
    const { start } = (await request.json()) as { start: string }
    return tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const a = myAppointment(db, phone, clinicId, String(params.id))
      if (a.status !== 'booked') fail(400, 'VALIDATION', 'This appointment can no longer be changed')
      const slot = slotsFor(db, a.doctorId, clinicDay(start), a.type).find((s) => s.start === start)
      if (!slot?.available) fail(409, 'SLOT_TAKEN', 'Slot taken')
      a.start = slot.start
      a.end = slot.end
      notify(db, {
        clinicId,
        channel: 'whatsapp',
        recipient: phone,
        template: 'booking_rescheduled',
        text: `Rescheduled to ${fmtDateTime(a.start)}.`,
      })
      changed(clinicId, a.id)
      return HttpResponse.json(withRefs(db, a.id))
    })
  }),

  http.get(`${API}/patient/slots`, ({ request }) =>
    tx((db) => {
      requirePatient(request, db)
      const url = new URL(request.url)
      return HttpResponse.json(
        slotsFor(
          db,
          url.searchParams.get('doctorId')!,
          url.searchParams.get('day')!,
          (url.searchParams.get('type') as 'clinic' | 'video') ?? 'clinic',
        ),
      )
    }),
  ),

  http.get(`${API}/patient/prescriptions`, ({ request }) =>
    tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const pid = new URL(request.url).searchParams.get('patientId')
      const ids = new Set(patientsForPhone(db, clinicId, phone).map((p) => p.id))
      return HttpResponse.json(
        db.prescriptions
          .filter((r) => ids.has(r.patientId) && (!pid || r.patientId === pid) && r.status === 'final')
          .sort((a, b) => (b.finalisedAt ?? '').localeCompare(a.finalisedAt ?? ''))
          .map((r) => rxDocument(db, r.id)),
      )
    }),
  ),

  http.get(`${API}/patient/visits`, ({ request }) =>
    tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const pid = new URL(request.url).searchParams.get('patientId')
      const ids = new Set(patientsForPhone(db, clinicId, phone).map((p) => p.id))
      return HttpResponse.json(
        db.visits
          .filter((v) => ids.has(v.patientId) && (!pid || v.patientId === pid) && v.status === 'finalised')
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((v) => ({
            id: v.id,
            date: v.date,
            diagnosis: v.diagnosis,
            complaints: v.complaints,
            doctorName: db.doctors.find((d) => d.id === v.doctorId)?.name,
            followUpDate: v.followUpDate,
          })),
      )
    }),
  ),

  http.get(`${API}/patient/attachments`, ({ request }) =>
    tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const pid = new URL(request.url).searchParams.get('patientId')
      const ids = new Set(patientsForPhone(db, clinicId, phone).map((p) => p.id))
      return HttpResponse.json(
        db.attachments
          .filter((a) => ids.has(a.patientId) && (!pid || a.patientId === pid))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      )
    }),
  ),

  http.post(`${API}/patient/attachments`, async ({ request }) => {
    await latency()
    const body = (await request.json()) as Pick<
      Attachment,
      'fileId' | 'name' | 'mime' | 'size' | 'kind' | 'patientId'
    >
    return tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      if (!patientsForPhone(db, clinicId, phone).some((p) => p.id === body.patientId))
        fail(403, 'FORBIDDEN', 'Not your record')
      const att: Attachment = {
        id: newId('att'),
        clinicId,
        uploadedBy: 'patient',
        createdAt: new Date().toISOString(),
        visitId: null,
        ...body,
      }
      db.attachments.push(att)
      return HttpResponse.json(att)
    })
  }),

  http.post(`${API}/patient/data-request`, async ({ request }) => {
    await latency()
    const { type, patientId } = (await request.json()) as {
      type: 'export' | 'delete' | 'withdraw_consent'
      patientId: string
    }
    return tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const p = patientsForPhone(db, clinicId, phone).find((x) => x.id === patientId)
      if (!p) fail(403, 'FORBIDDEN', 'Not your record')
      notify(db, {
        clinicId,
        channel: 'email',
        recipient: 'privacy@clinic (internal)',
        template: 'data_request',
        text: `Data request "${type}" received for patient ${p.id}. Respond within 30 days (DPDP Act).`,
      })
      return HttpResponse.json({ ok: true, reference: newId('dr').toUpperCase() })
    })
  }),

  // ---- Video calls (shared by doctor and patient) ----
  http.get(`${API}/calls/:appointmentId`, ({ request, params }) =>
    tx((db) => {
      const a = db.appointments.find((x) => x.id === params.appointmentId)
      if (!a || a.type !== 'video') fail(404, 'NOT_FOUND', 'Video appointment not found')
      const bearer = request.headers.get('Authorization')?.replace('Bearer ', '')
      const isStaff = db.sessions.some((x) => x.token === bearer && x.kind === 'staff')
      if (isStaff) {
        const { clinicId } = requireStaff(request, db, 'visit.write')
        if (a.clinicId !== clinicId) fail(404, 'NOT_FOUND', 'Not found')
      } else {
        const { phone, clinicId } = requirePatient(request, db)
        myAppointment(db, phone, clinicId, a.id)
      }
      const joinOpensAt = new Date(new Date(a.start).getTime() - JOIN_EARLY_MS).toISOString()
      return HttpResponse.json({
        appointment: withRefs(db, a.id),
        joinOpensAt,
        canJoin:
          Date.now() >= new Date(joinOpensAt).getTime() &&
          ['booked', 'checked_in', 'in_consultation'].includes(a.status),
        consentGiven: !!a.consentAt,
        clinicName: db.clinics.find((c) => c.id === a.clinicId)?.name,
      })
    }),
  ),

  http.post(`${API}/calls/:appointmentId/consent`, ({ request, params }) =>
    tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const a = myAppointment(db, phone, clinicId, String(params.appointmentId))
      a.consentAt = new Date().toISOString()
      return new HttpResponse(null, { status: 204 })
    }),
  ),

  /** Patient enters the waiting room: the clinic sees the patient as checked in. */
  http.post(`${API}/calls/:appointmentId/waiting`, ({ request, params }) =>
    tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const a = myAppointment(db, phone, clinicId, String(params.appointmentId))
      if (a.status === 'booked') {
        a.status = 'checked_in'
        a.checkedInAt = new Date().toISOString()
        changed(clinicId, a.id)
      }
      return new HttpResponse(null, { status: 204 })
    }),
  ),

  http.post(`${API}/calls/:appointmentId/stats`, async ({ request, params }) => {
    const body = (await request.json()) as { rttMs: number; reconnects: number; ok: boolean }
    return tx((db) => {
      const a = db.appointments.find((x) => x.id === params.appointmentId)
      if (a)
        db.callStats.push({
          clinicId: a.clinicId,
          appointmentId: a.id,
          ...body,
          at: new Date().toISOString(),
        })
      return new HttpResponse(null, { status: 204 })
    })
  }),

  http.get(`${API}/public/clinics/:slug/chat/config`, ({ params }) =>
    tx((db) => {
      const clinic = db.clinics.find((c) => c.slug === params.slug && c.onboardingDone)
      if (!clinic) return fail(404, 'NOT_FOUND', 'Clinic not found')
      return HttpResponse.json({ enabled: true })
    }),
  ),

  http.post(`${API}/public/clinics/:slug/chat`, async ({ request, params }) => {
    await latency()
    const body = (await request.json()) as { conversationId?: string; message: string }
    return tx((db) => {
      const clinic = db.clinics.find((c) => c.slug === params.slug && c.onboardingDone)
      if (!clinic) return fail(404, 'NOT_FOUND', 'Clinic not found')
      const doctors = db.doctors.filter((d) => d.clinicId === clinic.id && d.active)
      const firstDoc = doctors[0]
      const day = clinicDay()
      const freeSlot = firstDoc
        ? slotsFor(db, firstDoc.id, day, 'clinic').find((s) => s.available)
        : undefined
      const msg = body.message.toLowerCase()
      let reply = `${clinic.name} is located at ${clinic.address}, ${clinic.city}. We have ${doctors.length} active doctors.`
      const actions: Array<Record<string, unknown>> = []
      if (msg.includes('doctor') || msg.includes('fee')) {
        reply = doctors
          .map(
            (d) =>
              `${d.name} (${d.specialty}) — Clinic ${formatMoney(d.feeClinic)}, Video ${formatMoney(d.feeVideo)}`,
          )
          .join('\n')
      } else if (msg.includes('slot') && firstDoc && freeSlot) {
        reply = `${firstDoc.name} has a free clinic slot today at ${fmtDateTime(freeSlot.start)}.`
        actions.push({
          kind: 'BOOK',
          doctorId: firstDoc.id,
          day,
          start: freeSlot.start,
          type: 'clinic',
        })
      }
      return HttpResponse.json({
        conversationId: body.conversationId ?? `conv_mock_${Date.now()}`,
        reply,
        actions,
      })
    })
  }),

  http.post(`${API}/patient/chat`, async ({ request }) => {
    await latency()
    const body = (await request.json()) as { conversationId?: string; message: string }
    return tx((db) => {
      const { phone, clinicId } = requirePatient(request, db)
      const clinic = db.clinics.find((c) => c.id === clinicId)!
      const ids = new Set(patientsForPhone(db, clinicId, phone).map((p) => p.id))
      const appts = db.appointments.filter(
        (a) => ids.has(a.patientId) && a.clinicId === clinicId && a.status === 'booked',
      )
      const actions = appts.slice(0, 2).flatMap((a) => [
        ...(a.type === 'video' ? [{ kind: 'JOIN_CALL', appointmentId: a.id }] : []),
        { kind: 'MANAGE', appointmentId: a.id },
      ])
      const reply =
        appts.length > 0
          ? `You have ${appts.length} upcoming appointment(s) at ${clinic.name}.`
          : `You have no upcoming booked appointments at ${clinic.name}.`
      return HttpResponse.json({
        conversationId: body.conversationId ?? `conv_mock_${Date.now()}`,
        reply,
        actions,
      })
    })
  }),
]
