import { http, HttpResponse } from 'msw'
import { tx } from '../db'
import { newId } from '../seed'
import {
  API,
  changed,
  fail,
  latency,
  notify,
  requireStaff,
  requireWritable,
  withAge,
  withRefs,
} from '../helpers'
import type { Attachment, Prescription, RxItem, TimelineItem, Visit } from '@/shared/api/types'
import { fmtDate } from '@/shared/lib/utils'

export const recordHandlers = [
  http.get(`${API}/audit-logs/patients/:patientId`, ({ request, params }) =>
    tx((db) => {
      const { clinicId, user } = requireStaff(request, db, 'clinic.manage')
      const pid = String(params.patientId)
      const patient = db.patients.find((p) => p.id === pid && p.clinicId === clinicId)
      if (!patient) fail(404, 'NOT_FOUND', 'Patient not found')
      return HttpResponse.json({
        items: [
          {
            id: `aud_demo_${pid}`,
            clinicId,
            userId: user.id,
            actorPhone: null,
            actorRole: user.role,
            action: 'view',
            entity: 'patient',
            entityId: pid,
            patientId: pid,
            ip: '127.0.0.1',
            requestId: 'demo-req',
            createdAt: new Date().toISOString(),
          },
        ],
        nextCursor: null,
      })
    }),
  ),

  http.get(`${API}/patients/:id/timeline`, ({ request, params }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db, 'patient.read')
      const pid = String(params.id)
      const items: TimelineItem[] = []
      for (const v of db.visits.filter(
        (x) => x.patientId === pid && x.clinicId === clinicId && x.status === 'finalised',
      )) {
        const d = db.doctors.find((x) => x.id === v.doctorId)
        items.push({
          id: `t_${v.id}`,
          kind: 'visit',
          date: v.date,
          title: v.diagnosis.join(', ') || 'Consultation',
          subtitle: `${d?.name} · ${v.complaints}`,
          refId: v.id,
        })
      }
      for (const r of db.prescriptions.filter(
        (x) => x.patientId === pid && x.clinicId === clinicId && x.status !== 'draft',
      )) {
        items.push({
          id: `t_${r.id}`,
          kind: 'prescription',
          date: r.finalisedAt ?? r.createdAt,
          title: `Prescription v${r.version}${r.status === 'superseded' ? ' (superseded)' : ''}`,
          subtitle: r.items.map((i) => i.medicine).join(', '),
          refId: r.id,
        })
      }
      for (const a of db.attachments.filter((x) => x.patientId === pid && x.clinicId === clinicId)) {
        items.push({
          id: `t_${a.id}`,
          kind: 'report',
          date: a.createdAt,
          title: a.name,
          subtitle: a.kind.replace('_', ' '),
          refId: a.id,
        })
      }
      for (const a of db.appointments.filter(
        (x) =>
          x.patientId === pid &&
          x.clinicId === clinicId &&
          ['booked', 'checked_in', 'no_show', 'cancelled'].includes(x.status),
      )) {
        items.push({
          id: `t_${a.id}`,
          kind: 'appointment',
          date: a.start,
          title: `Appointment ${a.status.replace('_', ' ')}`,
          subtitle: `${a.type} · ${db.doctors.find((d) => d.id === a.doctorId)?.name}`,
          refId: a.id,
        })
      }
      return HttpResponse.json(items.sort((a, b) => b.date.localeCompare(a.date)))
    }),
  ),

  http.get(`${API}/patients/:id/visits`, ({ request, params }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db, 'patient.read')
      return HttpResponse.json(
        db.visits
          .filter((v) => v.patientId === params.id && v.clinicId === clinicId && v.status === 'finalised')
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((v) => ({ ...v, doctorName: db.doctors.find((d) => d.id === v.doctorId)?.name })),
      )
    }),
  ),

  http.get(`${API}/patients/:id/prescriptions`, ({ request, params }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db, 'patient.read')
      return HttpResponse.json(
        db.prescriptions
          .filter((r) => r.patientId === params.id && r.clinicId === clinicId && r.status !== 'draft')
          .sort((a, b) => (b.finalisedAt ?? b.createdAt).localeCompare(a.finalisedAt ?? a.createdAt)),
      )
    }),
  ),

  http.get(`${API}/patients/:id/attachments`, ({ request, params }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db, 'patient.read')
      return HttpResponse.json(
        db.attachments
          .filter((a) => a.patientId === params.id && a.clinicId === clinicId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      )
    }),
  ),

  http.post(`${API}/patients/:id/attachments`, async ({ request, params }) => {
    await latency()
    const body = (await request.json()) as Pick<
      Attachment,
      'fileId' | 'name' | 'mime' | 'size' | 'kind' | 'visitId'
    >
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'patient.write')
      requireWritable(db, clinicId)
      const att: Attachment = {
        id: newId('att'),
        clinicId,
        patientId: String(params.id),
        uploadedBy: 'staff',
        createdAt: new Date().toISOString(),
        ...body,
      }
      db.attachments.push(att)
      return HttpResponse.json(att)
    })
  }),

  http.get(`${API}/patients/:id/vitals`, ({ request, params }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db, 'patient.read')
      return HttpResponse.json(
        db.visits
          .filter((v) => v.patientId === params.id && v.clinicId === clinicId && v.status === 'finalised')
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((v) => ({
            date: v.date,
            label: fmtDate(v.date, { day: 'numeric', month: 'short' }),
            ...v.vitals,
          })),
      )
    }),
  ),

  // ---- Consultation ----
  /** Start (or resume) the consultation for an appointment: sets "in consultation" and returns the draft visit + Rx. */
  http.post(`${API}/appointments/:id/consultation`, async ({ request, params }) => {
    await latency()
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'visit.write')
      requireWritable(db, clinicId)
      const a = db.appointments.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!a) fail(404, 'NOT_FOUND', 'Appointment not found')
      let visit = a.visitId ? db.visits.find((v) => v.id === a.visitId) : undefined
      if (!visit) {
        visit = {
          id: newId('vis'),
          clinicId,
          appointmentId: a.id,
          patientId: a.patientId,
          doctorId: a.doctorId,
          date: new Date().toISOString(),
          vitals: {},
          complaints: a.reason ?? '',
          examination: '',
          diagnosis: [],
          notes: '',
          status: 'draft',
          updatedAt: new Date().toISOString(),
        }
        db.visits.push(visit)
        a.visitId = visit.id
      }
      if (a.status === 'booked' || a.status === 'checked_in') a.status = 'in_consultation'
      let rx = db.prescriptions.find((r) => r.visitId === visit!.id && r.status === 'draft')
      const final = db.prescriptions.filter((r) => r.visitId === visit!.id && r.status === 'final')
      if (!rx && !final.length) {
        rx = {
          id: newId('rx'),
          clinicId,
          visitId: visit.id,
          patientId: a.patientId,
          doctorId: a.doctorId,
          version: 1,
          status: 'draft',
          items: [],
          advice: '',
          followUpDate: null,
          createdAt: new Date().toISOString(),
          sentVia: [],
        }
        db.prescriptions.push(rx)
      }
      changed(clinicId, a.id)
      return HttpResponse.json(consultationPayload(db, a.id))
    })
  }),

  http.get(`${API}/appointments/:id/consultation`, ({ request, params }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db, 'visit.write')
      const a = db.appointments.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!a?.visitId) fail(404, 'NOT_FOUND', 'Consultation not started')
      return HttpResponse.json(consultationPayload(db, a.id))
    }),
  ),

  /** Autosave the visit draft. */
  http.patch(`${API}/visits/:id`, async ({ request, params }) => {
    await latency()
    const patch = (await request.json()) as Partial<Visit>
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'visit.write')
      const v = db.visits.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!v) fail(404, 'NOT_FOUND', 'Visit not found')
      if (v.status === 'finalised') fail(400, 'VALIDATION', 'Visit is finalised')
      const { id: _i, clinicId: _c, status: _s, ...allowed } = patch
      Object.assign(v, allowed, { updatedAt: new Date().toISOString() })
      return HttpResponse.json(v)
    })
  }),

  /** Autosave the prescription draft. */
  http.put(`${API}/prescriptions/:id`, async ({ request, params }) => {
    await latency()
    const body = (await request.json()) as Pick<Prescription, 'items' | 'advice' | 'followUpDate'>
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'prescription.write')
      const rx = db.prescriptions.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!rx) fail(404, 'NOT_FOUND', 'Prescription not found')
      if (rx.status !== 'draft') fail(400, 'VALIDATION', 'Final prescriptions are read-only')
      rx.items = body.items
      rx.advice = body.advice
      rx.followUpDate = body.followUpDate ?? null
      return HttpResponse.json(rx)
    })
  }),

  /** Finish consultation: validate, finalise visit + Rx (superseding older versions), complete appointment, send. */
  http.post(`${API}/visits/:id/finish`, async ({ request, params }) => {
    await latency()
    const body = (await request.json()) as { followUpDate?: string | null; send: ('whatsapp' | 'email')[] }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'visit.write')
      const v = db.visits.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!v) fail(404, 'NOT_FOUND', 'Visit not found')
      const rx = db.prescriptions.find((r) => r.visitId === v.id && r.status === 'draft')
      if (rx) {
        const bad = rx.items.find((i) => !i.dose || !i.days)
        if (bad) fail(400, 'VALIDATION', `Dose and duration are required for ${bad.medicine}`)
        if (rx.items.some((i) => i.aiDraft))
          fail(400, 'VALIDATION', 'Review the AI draft rows before finishing')
        for (const old of db.prescriptions.filter((r) => r.visitId === v.id && r.status === 'final'))
          old.status = 'superseded'
        rx.status = 'final'
        rx.finalisedAt = new Date().toISOString()
        rx.followUpDate = body.followUpDate ?? rx.followUpDate ?? null
      }
      v.status = 'finalised'
      v.followUpDate = body.followUpDate ?? null
      const a = db.appointments.find((x) => x.id === v.appointmentId)
      if (a) a.status = 'completed'
      const p = db.patients.find((x) => x.id === v.patientId)!
      p.lastVisitAt = v.date
      const finalRx = rx ?? db.prescriptions.find((r) => r.visitId === v.id && r.status === 'final')
      if (finalRx) sendRx(db, finalRx, body.send)
      if (body.followUpDate) {
        notify(db, {
          clinicId,
          channel: 'whatsapp',
          recipient: p.phone,
          template: 'follow_up_scheduled',
          text: `Follow-up advised on ${fmtDate(body.followUpDate)}. Book at ${location.origin}/c/${db.clinics.find((c) => c.id === clinicId)!.slug}`,
        })
      }
      changed(clinicId, a?.id)
      return HttpResponse.json({ visit: v, prescription: finalRx })
    })
  }),

  /** Revise a final prescription: creates a new draft version; the old one is superseded when finalised. */
  http.post(`${API}/prescriptions/:id/revise`, async ({ request, params }) => {
    await latency()
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'prescription.write')
      const rx = db.prescriptions.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!rx) fail(404, 'NOT_FOUND', 'Prescription not found')
      const draft: Prescription = {
        ...rx,
        id: newId('rx'),
        version: rx.version + 1,
        status: 'draft',
        createdAt: new Date().toISOString(),
        finalisedAt: null,
        sentVia: [],
        items: rx.items.map((i) => ({ ...i, id: newId('rxi') })),
      }
      db.prescriptions.push(draft)
      const v = db.visits.find((x) => x.id === rx.visitId)
      if (v) v.status = 'draft'
      return HttpResponse.json(draft)
    })
  }),

  http.get(`${API}/prescriptions/:id`, ({ request, params }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db, 'patient.read')
      const rx = db.prescriptions.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!rx) fail(404, 'NOT_FOUND', 'Prescription not found')
      return HttpResponse.json(rxDocument(db, rx.id))
    }),
  ),

  http.post(`${API}/prescriptions/:id/send`, async ({ request, params }) => {
    await latency()
    const { channel } = (await request.json()) as { channel: 'whatsapp' | 'email' }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'prescription.write')
      const rx = db.prescriptions.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!rx || rx.status === 'draft') fail(400, 'VALIDATION', 'Finalise before sending')
      sendRx(db, rx, [channel])
      return HttpResponse.json(rx)
    })
  }),

  http.get(`${API}/medicines`, ({ request }) =>
    tx((db) => {
      requireStaff(request, db)
      const q = (new URL(request.url).searchParams.get('q') ?? '').toLowerCase()
      return HttpResponse.json(
        db.medicines
          .filter((m) => !q || m.name.toLowerCase().includes(q))
          .sort((a, b) => Number(!!b.favourite) - Number(!!a.favourite) || a.name.localeCompare(b.name))
          .slice(0, 30),
      )
    }),
  ),

  http.get(`${API}/rx-templates`, ({ request }) =>
    tx((db) => {
      const { user } = requireStaff(request, db, 'prescription.write')
      return HttpResponse.json(db.templates.filter((t) => t.doctorId === user.doctorId))
    }),
  ),

  http.post(`${API}/rx-templates`, async ({ request }) => {
    await latency()
    const body = (await request.json()) as { name: string; items: Omit<RxItem, 'id'>[]; advice: string }
    return tx((db) => {
      const { user } = requireStaff(request, db, 'prescription.write')
      const t = { id: newId('tpl'), doctorId: user.doctorId ?? '', ...body }
      db.templates.push(t)
      return HttpResponse.json(t)
    })
  }),

  /** AI dictation (feature-flagged). The mock "transcribes" to a fixed draft so the review UI can be shown. */
  http.post(`${API}/ai/dictation`, async ({ request }) => {
    await latency()
    await new Promise((r) => setTimeout(r, 900))
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'prescription.write')
      const c = db.clinics.find((x) => x.id === clinicId)!
      if (!c.settings.flags.aiDictation) fail(403, 'FORBIDDEN', 'AI dictation is off')
      const rows: Omit<RxItem, 'id'>[] = [
        { medicine: 'Paracetamol 650 mg', dose: '1-1-1', timing: 'after_food', days: 3, aiDraft: true },
        { medicine: 'Pantoprazole 40 mg', dose: '1-0-0', timing: 'empty_stomach', days: 5, aiDraft: true },
        {
          medicine: 'Coldrelief Plus',
          dose: '1-0-1',
          timing: 'after_food',
          days: 3,
          aiDraft: true,
          unmatched: true,
        },
      ]
      return HttpResponse.json({
        transcript:
          'Paracetamol 650 three times a day for three days, pantoprazole 40 before breakfast for five days, coldrelief plus twice daily for three days.',
        rows,
      })
    })
  }),
]

function consultationPayload(db: Parameters<Parameters<typeof tx>[0]>[0], appointmentId: string) {
  const a = db.appointments.find((x) => x.id === appointmentId)!
  const visit = db.visits.find((v) => v.id === a.visitId)!
  const rxs = db.prescriptions.filter((r) => r.visitId === visit.id).sort((x, y) => y.version - x.version)
  const prescription = rxs.find((r) => r.status === 'draft') ?? rxs[0] ?? null
  const patient = withAge(db.patients.find((p) => p.id === a.patientId)!)
  const pastDiagnoses = Array.from(
    new Set(
      db.visits
        .filter((v) => v.patientId === patient.id && v.status === 'finalised')
        .flatMap((v) => v.diagnosis),
    ),
  )
  return { appointment: withRefs(db, a.id), visit, prescription, versions: rxs, patient, pastDiagnoses }
}

export function rxDocument(db: Parameters<Parameters<typeof tx>[0]>[0], rxId: string) {
  const rx = db.prescriptions.find((x) => x.id === rxId)!
  const v = db.visits.find((x) => x.id === rx.visitId)
  const doctor = db.doctors.find((d) => d.id === rx.doctorId)!
  const clinic = db.clinics.find((c) => c.id === rx.clinicId)!
  const patient = withAge(db.patients.find((p) => p.id === rx.patientId)!)
  const versions = db.prescriptions
    .filter((r) => r.visitId === rx.visitId)
    .sort((a, b) => b.version - a.version)
    .map((r) => ({ id: r.id, version: r.version, status: r.status, finalisedAt: r.finalisedAt }))
  return {
    prescription: rx,
    visit: v ? { date: v.date, vitals: v.vitals, complaints: v.complaints, diagnosis: v.diagnosis } : null,
    doctor: {
      name: doctor.name,
      qualification: doctor.qualification,
      registrationNo: doctor.registrationNo,
      specialty: doctor.specialty,
      signatureFileId: doctor.signatureFileId,
    },
    clinic: {
      name: clinic.name,
      address: clinic.address,
      city: clinic.city,
      phone: clinic.phone,
      email: clinic.email,
      logoFileId: clinic.logoFileId,
      letterheadNote: clinic.letterheadNote,
    },
    patient: {
      name: patient.name,
      ageYears: patient.ageYears,
      gender: patient.gender,
      allergies: patient.allergies,
      phone: patient.phone,
    },
    versions,
  }
}

function sendRx(
  db: Parameters<Parameters<typeof tx>[0]>[0],
  rx: Prescription,
  channels: ('whatsapp' | 'email')[],
) {
  const p = db.patients.find((x) => x.id === rx.patientId)!
  const clinic = db.clinics.find((c) => c.id === rx.clinicId)!
  for (const channel of channels) {
    const recipient = channel === 'email' ? (p.email ?? '') : p.phone
    const ok = channel === 'whatsapp' || !!p.email
    rx.sentVia.push({ channel, status: ok ? 'delivered' : 'failed', at: new Date().toISOString() })
    notify(db, {
      clinicId: rx.clinicId,
      channel,
      recipient: recipient || '(no email on file)',
      template: 'prescription_ready',
      text: `Your prescription from ${clinic.name} is ready. View or download it in your patient portal: ${location.origin}/me`,
      status: ok ? 'delivered' : 'failed',
    })
  }
}
