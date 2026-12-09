import { http, HttpResponse } from 'msw'
import { tx } from '../db'
import { newId } from '../seed'
import {
  API,
  changed,
  fail,
  latency,
  maskForRole,
  nextToken,
  notify,
  requireStaff,
  requireWritable,
  slotsFor,
  withAge,
  withRefs,
} from '../helpers'
import type { Appointment, Patient } from '@/shared/api/types'
import { clinicDay, fmtDateTime, formatMoney } from '@/shared/lib/utils'

type NewPatient = Pick<Patient, 'name' | 'phone' | 'gender'> & {
  dob?: string | null
  ageYears?: number | null
  email?: string | null
}

export function createPatient(
  db: Parameters<Parameters<typeof tx>[0]>[0],
  clinicId: string,
  p: NewPatient,
): Patient {
  const patient: Patient = {
    id: newId('pat'),
    clinicId,
    name: p.name.trim(),
    phone: p.phone,
    dob: p.dob || null,
    ageYears: p.dob ? null : (p.ageYears ?? null),
    gender: p.gender,
    bloodGroup: null,
    allergies: [],
    conditions: [],
    email: p.email ?? null,
    createdAt: new Date().toISOString(),
    lastVisitAt: null,
  }
  db.patients.push(patient)
  return patient
}

export const appointmentHandlers = [
  http.get(`${API}/appointments`, ({ request }) =>
    tx((db) => {
      const { clinicId, user } = requireStaff(request, db)
      const url = new URL(request.url)
      const from = url.searchParams.get('from') ?? clinicDay()
      const to = url.searchParams.get('to') ?? from
      const doctorId = url.searchParams.get('doctorId')
      // Online bookings still waiting for payment are not shown to the clinic.
      const pending = new Set(db.orders.filter((o) => o.status !== 'paid').map((o) => o.appointmentId))
      const list = db.appointments
        .filter(
          (a) =>
            a.clinicId === clinicId &&
            !pending.has(a.id) &&
            clinicDay(a.start) >= from &&
            clinicDay(a.start) <= to &&
            (!doctorId || doctorId === 'all' || a.doctorId === doctorId),
        )
        .sort((a, b) => a.start.localeCompare(b.start))
        .map((a) => maskForRole(user, withRefs(db, a.id)))
      return HttpResponse.json(list)
    }),
  ),

  http.get(`${API}/appointments/:id`, ({ request, params }) =>
    tx((db) => {
      const { clinicId, user } = requireStaff(request, db)
      const a = db.appointments.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!a) fail(404, 'NOT_FOUND', 'Appointment not found')
      return HttpResponse.json(maskForRole(user, withRefs(db, a.id)))
    }),
  ),

  http.get(`${API}/slots`, ({ request }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db)
      const url = new URL(request.url)
      const doctorId = url.searchParams.get('doctorId')!
      if (!db.doctors.some((d) => d.id === doctorId && d.clinicId === clinicId))
        fail(404, 'NOT_FOUND', 'Doctor not found')
      const type = (url.searchParams.get('type') as 'clinic' | 'video' | null) ?? undefined
      return HttpResponse.json(slotsFor(db, doctorId, url.searchParams.get('day') ?? clinicDay(), type))
    }),
  ),

  /** Reception books on behalf of a patient (phone call). */
  http.post(`${API}/appointments`, async ({ request }) => {
    await latency()
    const body = (await request.json()) as {
      doctorId: string
      patientId: string
      start: string
      type: 'clinic' | 'video'
    }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'appointment.manage')
      requireWritable(db, clinicId)
      const doc = db.doctors.find((d) => d.id === body.doctorId && d.clinicId === clinicId)
      if (!doc) fail(404, 'NOT_FOUND', 'Doctor not found')
      const day = clinicDay(body.start)
      const slot = slotsFor(db, doc.id, day, body.type).find((s) => s.start === body.start)
      if (!slot?.available) fail(409, 'SLOT_TAKEN', 'Slot taken')
      const appt: Appointment = {
        id: newId('apt'),
        clinicId,
        doctorId: doc.id,
        patientId: body.patientId,
        start: slot.start,
        end: slot.end,
        type: body.type,
        status: 'booked',
        source: 'reception',
        paymentStatus: 'unpaid',
        fee: body.type === 'video' ? doc.feeVideo : doc.feeClinic,
        createdAt: new Date().toISOString(),
      }
      db.appointments.push(appt)
      const p = db.patients.find((x) => x.id === body.patientId)!
      notify(db, {
        clinicId,
        channel: 'whatsapp',
        recipient: p.phone,
        template: 'appointment_confirmed',
        text: `Hi ${p.name.split(' ')[0]}, your ${body.type} appointment with ${doc.name} is confirmed for ${fmtDateTime(slot.start)}.`,
      })
      changed(clinicId, appt.id)
      return HttpResponse.json(withRefs(db, appt.id))
    })
  }),

  http.patch(`${API}/appointments/:id`, async ({ request, params }) => {
    await latency()
    const { action, start } = (await request.json()) as {
      action: 'check_in' | 'no_show' | 'cancel' | 'reschedule' | 'undo_check_in'
      start?: string
    }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'queue.manage')
      requireWritable(db, clinicId)
      const a = db.appointments.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!a) fail(404, 'NOT_FOUND', 'Appointment not found')
      const p = db.patients.find((x) => x.id === a.patientId)!
      switch (action) {
        case 'check_in':
          if (a.status !== 'booked') fail(400, 'VALIDATION', 'Only booked appointments can be checked in')
          a.status = 'checked_in'
          a.checkedInAt = new Date().toISOString()
          a.token = a.token ?? nextToken(db, clinicId, a.doctorId)
          break
        case 'undo_check_in':
          a.status = 'booked'
          a.checkedInAt = null
          break
        case 'no_show':
          a.status = 'no_show'
          break
        case 'cancel':
          a.status = 'cancelled'
          notify(db, {
            clinicId,
            channel: 'whatsapp',
            recipient: p.phone,
            template: 'appointment_cancelled',
            text: `Your appointment on ${fmtDateTime(a.start)} was cancelled by the clinic. Reply to rebook.`,
          })
          break
        case 'reschedule': {
          if (!start) fail(400, 'VALIDATION', 'start required')
          const slot = slotsFor(db, a.doctorId, clinicDay(start), a.type).find((s) => s.start === start)
          if (!slot?.available) fail(409, 'SLOT_TAKEN', 'Slot taken')
          a.start = slot.start
          a.end = slot.end
          a.status = 'booked'
          notify(db, {
            clinicId,
            channel: 'whatsapp',
            recipient: p.phone,
            template: 'appointment_rescheduled',
            text: `Your appointment is moved to ${fmtDateTime(a.start)}.`,
          })
          break
        }
      }
      changed(clinicId, a.id)
      return HttpResponse.json(withRefs(db, a.id))
    })
  }),

  /** Desk payment collection (cash/UPI at the counter). */
  http.post(`${API}/appointments/:id/payment`, async ({ request, params }) => {
    await latency()
    const { method } = (await request.json()) as { method: 'cash' | 'upi' | 'card' }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'queue.manage')
      const a = db.appointments.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!a) fail(404, 'NOT_FOUND', 'Appointment not found')
      if (a.paymentStatus === 'paid') fail(400, 'VALIDATION', 'Already paid')
      a.paymentStatus = 'paid'
      db.payments.push({
        id: newId('pay'),
        clinicId,
        appointmentId: a.id,
        patientId: a.patientId,
        amount: a.fee,
        method,
        status: 'captured',
        refundStatus: 'none',
        refundedAmount: 0,
        createdAt: new Date().toISOString(),
      })
      changed(clinicId, a.id)
      return HttpResponse.json(withRefs(db, a.id))
    })
  }),

  /** Walk-in: select or create a patient, assign doctor, get a token immediately. */
  http.post(`${API}/walk-in`, async ({ request }) => {
    await latency()
    const body = (await request.json()) as { patientId?: string; newPatient?: NewPatient; doctorId: string }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'queue.manage')
      requireWritable(db, clinicId)
      const doc = db.doctors.find((d) => d.id === body.doctorId && d.clinicId === clinicId)
      if (!doc) fail(404, 'NOT_FOUND', 'Doctor not found')
      let patient = body.patientId
        ? db.patients.find((p) => p.id === body.patientId && p.clinicId === clinicId)
        : undefined
      if (!patient && body.newPatient) patient = createPatient(db, clinicId, body.newPatient)
      if (!patient) fail(400, 'VALIDATION', 'Patient required')
      const now = new Date()
      const appt: Appointment = {
        id: newId('apt'),
        clinicId,
        doctorId: doc.id,
        patientId: patient.id,
        start: now.toISOString(),
        end: new Date(now.getTime() + doc.slotMinutes * 60_000).toISOString(),
        type: 'clinic',
        status: 'checked_in',
        source: 'walk_in',
        token: nextToken(db, clinicId, doc.id),
        checkedInAt: now.toISOString(),
        paymentStatus: 'unpaid',
        fee: doc.feeClinic,
        createdAt: now.toISOString(),
      }
      db.appointments.push(appt)
      notify(db, {
        clinicId,
        channel: 'whatsapp',
        recipient: patient.phone,
        template: 'walk_in_token',
        text: `Welcome to ${db.clinics.find((c) => c.id === clinicId)!.name}. Your token for ${doc.name} is ${appt.token}. Fee ${formatMoney(appt.fee)}.`,
      })
      changed(clinicId, appt.id)
      return HttpResponse.json(withRefs(db, appt.id))
    })
  }),

  // ---- Patients ----
  // Search terms travel in the request body, never in the URL (FE-034).
  http.post(`${API}/patients/search`, async ({ request }) => {
    const body = (await request.json()) as { q?: string; page?: number; pageSize?: number }
    return tx((db) => {
      const { clinicId, user } = requireStaff(request, db)
      if (!user.permissions.includes('patient.read') && !user.permissions.includes('patient.read.limited'))
        fail(403, 'FORBIDDEN', 'Not allowed')
      const q = (body.q ?? '').toLowerCase().trim()
      const page = body.page ?? 1
      const pageSize = body.pageSize ?? 10
      const all = db.patients
        .filter((p) => p.clinicId === clinicId)
        .filter(
          (p) =>
            !q ||
            p.name.toLowerCase().includes(q) ||
            p.phone.replace(/\D/g, '').includes(q.replace(/\D/g, '') || '§'),
        )
        .sort((a, b) => (b.lastVisitAt ?? b.createdAt).localeCompare(a.lastVisitAt ?? a.createdAt))
        .map(withAge)
        .map((p) =>
          user.permissions.includes('patient.phone.full')
            ? p
            : {
                ...p,
                phone: `+${p.phone.replace(/\D/g, '').slice(0, 2)} ••••• ${p.phone.slice(-4)}`,
                allergies: [],
                conditions: [],
              },
        )
      return HttpResponse.json({
        items: all.slice((page - 1) * pageSize, page * pageSize),
        total: all.length,
        page,
        pageSize,
      })
    })
  }),

  /** Duplicate check: patients that share a phone number (family members share phones in India). */
  http.post(`${API}/patients/match`, async ({ request }) => {
    const { phone } = (await request.json()) as { phone: string }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db)
      const digits = phone.replace(/\D/g, '').slice(-10)
      return HttpResponse.json(
        db.patients
          .filter((p) => p.clinicId === clinicId && p.phone.replace(/\D/g, '').endsWith(digits))
          .map(withAge),
      )
    })
  }),

  http.post(`${API}/patients`, async ({ request }) => {
    await latency()
    const body = (await request.json()) as NewPatient & { force?: boolean }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'patient.write')
      requireWritable(db, clinicId)
      const dup = db.patients.find(
        (p) =>
          p.clinicId === clinicId &&
          p.phone === body.phone &&
          p.name.toLowerCase() === body.name.trim().toLowerCase(),
      )
      if (dup && !body.force) fail(409, 'DUPLICATE_PATIENT', 'Duplicate patient')
      return HttpResponse.json(withAge(createPatient(db, clinicId, body)))
    })
  }),

  http.get(`${API}/patients/:id`, ({ request, params }) =>
    tx((db) => {
      const { clinicId, user } = requireStaff(request, db)
      const p = db.patients.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!p) fail(404, 'NOT_FOUND', 'Patient not found')
      if (!user.permissions.includes('patient.read')) {
        return HttpResponse.json({
          ...withAge(p),
          phone: `+${p.phone.replace(/\D/g, '').slice(0, 2)} ••••• ${p.phone.slice(-4)}`,
          allergies: [],
          conditions: [],
        })
      }
      return HttpResponse.json(withAge(p))
    }),
  ),

  http.patch(`${API}/patients/:id`, async ({ request, params }) => {
    await latency()
    const patch = (await request.json()) as Partial<Patient>
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'patient.write')
      const p = db.patients.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!p) fail(404, 'NOT_FOUND', 'Patient not found')
      const { id: _i, clinicId: _c, ...allowed } = patch
      Object.assign(p, allowed)
      return HttpResponse.json(withAge(p))
    })
  }),
]
