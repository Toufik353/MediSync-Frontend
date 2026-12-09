import { sampleReportSvg } from '../sampleReport'
import { http, HttpResponse } from 'msw'
import { tx, loadDb } from '../db'
import { defaultWeek, newId, type DbUser } from '../seed'
import { putBlob, getBlob } from '../blobStore'
import {
  API,
  changed,
  fail,
  latency,
  notify,
  publicUser,
  requireStaff,
  requireWritable,
  withRefs,
} from '../helpers'
import type { Clinic, Doctor, Leave, ScheduleBlock } from '@/shared/api/types'
import { addDays, clinicDay } from '@/shared/lib/utils'

export const clinicHandlers = [
  http.get(`${API}/clinic`, ({ request }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db)
      const c = db.clinics.find((x) => x.id === clinicId)
      if (!c) fail(404, 'NOT_FOUND', 'Clinic not found')
      return HttpResponse.json(c)
    }),
  ),

  http.patch(`${API}/clinic`, async ({ request }) => {
    await latency()
    const patch = (await request.json()) as Partial<Clinic>
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'clinic.manage')
      const c = db.clinics.find((x) => x.id === clinicId)!
      const { id: _id, plan: _plan, slug: _slug, ...allowed } = patch
      Object.assign(c, allowed, allowed.settings ? { settings: { ...c.settings, ...allowed.settings } } : {})
      return HttpResponse.json(c)
    })
  }),

  // ---- Doctors ----
  http.get(`${API}/doctors`, ({ request }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db)
      return HttpResponse.json(db.doctors.filter((d) => d.clinicId === clinicId))
    }),
  ),

  http.post(`${API}/doctors`, async ({ request }) => {
    await latency()
    const body = (await request.json()) as Partial<Doctor> & {
      email?: string
      invite?: boolean
      isMe?: boolean
    }
    return tx((db) => {
      const { clinicId, user } = requireStaff(request, db, 'staff.manage')
      requireWritable(db, clinicId)
      const clinic = db.clinics.find((c) => c.id === clinicId)!
      const count = db.doctors.filter((d) => d.clinicId === clinicId && d.active).length
      if (count >= clinic.plan.doctorLimit) fail(402, 'PLAN_LIMIT', 'Doctor limit reached')
      const colors = ['#0f766e', '#7c3aed', '#c2410c', '#1d4ed8', '#be185d']
      const doctor: Doctor = {
        id: newId('doc'),
        clinicId,
        userId: null,
        name: body.name ?? 'Doctor',
        specialty: body.specialty ?? '',
        qualification: body.qualification ?? '',
        registrationNo: body.registrationNo ?? '',
        feeClinic: body.feeClinic ?? 50000,
        feeVideo: body.feeVideo ?? 40000,
        slotMinutes: body.slotMinutes ?? 15,
        bio: body.bio,
        signatureFileId: body.signatureFileId ?? null,
        active: true,
        color: colors[count % colors.length]!,
      }
      db.doctors.push(doctor)
      db.schedules[doctor.id] = defaultWeek(doctor.slotMinutes)
      if (body.isMe) {
        // The admin is also a doctor: link the account and add clinical permissions.
        doctor.userId = user.id
        user.doctorId = doctor.id
        user.permissions = Array.from(new Set([...user.permissions, 'visit.write', 'prescription.write']))
      } else if (body.email) {
        const docPerms = db.users.find((u) => u.role === 'doctor')!.permissions
        const invited: DbUser = {
          id: newId('usr'),
          clinicId,
          name: doctor.name,
          email: body.email,
          role: 'doctor',
          doctorId: doctor.id,
          twoFactorEnabled: false,
          status: 'invited',
          permissions: docPerms,
          password: crypto.randomUUID(),
          inviteToken: crypto.randomUUID().replace(/-/g, ''),
        }
        doctor.userId = invited.id
        db.users.push(invited)
        notify(db, {
          clinicId,
          channel: 'email',
          recipient: body.email,
          template: 'staff_invite',
          text: `${clinic.name} invited you to MediSync as a doctor. Accept: ${location.origin}/auth/invite/${invited.inviteToken}`,
        })
      }
      return HttpResponse.json(doctor)
    })
  }),

  http.patch(`${API}/doctors/:id`, async ({ request, params }) => {
    await latency()
    const patch = (await request.json()) as Partial<Doctor>
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'staff.manage')
      const d = db.doctors.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!d) fail(404, 'NOT_FOUND', 'Doctor not found')
      const { id: _i, clinicId: _c, ...allowed } = patch
      Object.assign(d, allowed)
      return HttpResponse.json(d)
    })
  }),

  // ---- Schedule & leave ----
  http.get(`${API}/doctors/:id/schedule`, ({ request, params }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db)
      const d = db.doctors.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!d) fail(404, 'NOT_FOUND', 'Doctor not found')
      return HttpResponse.json({
        blocks: db.schedules[d.id] ?? [],
        // Upcoming leave plus the last six months, so the leave calendar can show history.
        leaves: db.leaves
          .filter((l) => l.doctorId === d.id && l.to >= addDays(clinicDay(), -183))
          .sort((a, b) => a.from.localeCompare(b.from)),
      })
    }),
  ),

  http.put(`${API}/doctors/:id/schedule`, async ({ request, params }) => {
    await latency()
    const { blocks } = (await request.json()) as { blocks: ScheduleBlock[] }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'schedule.manage')
      const d = db.doctors.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!d) fail(404, 'NOT_FOUND', 'Doctor not found')
      for (const wd of [0, 1, 2, 3, 4, 5, 6]) {
        const day = blocks.filter((b) => b.weekday === wd).sort((a, b) => a.start.localeCompare(b.start))
        for (let i = 0; i < day.length; i++) {
          if (day[i]!.start >= day[i]!.end) fail(400, 'VALIDATION', 'A block ends before it starts')
          if (i > 0 && day[i]!.start < day[i - 1]!.end) fail(400, 'VALIDATION', 'Time blocks overlap')
        }
      }
      db.schedules[d.id] = blocks
      return HttpResponse.json({ blocks })
    })
  }),

  http.post(`${API}/doctors/:id/leaves`, async ({ request, params }) => {
    await latency()
    const body = (await request.json()) as Omit<Leave, 'id' | 'doctorId'> & { preview?: boolean }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'schedule.manage')
      const d = db.doctors.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!d) fail(404, 'NOT_FOUND', 'Doctor not found')
      const affected = db.appointments
        .filter(
          (a) =>
            a.doctorId === d.id &&
            (a.status === 'booked' || a.status === 'checked_in') &&
            clinicDay(a.start) >= body.from &&
            clinicDay(a.start) <= body.to,
        )
        .map((a) => withRefs(db, a.id))
      if (body.preview) return HttpResponse.json({ leave: null, affected })
      const leave: Leave = {
        id: newId('lv'),
        doctorId: d.id,
        from: body.from,
        to: body.to,
        reason: body.reason,
      }
      db.leaves.push(leave)
      return HttpResponse.json({ leave, affected })
    })
  }),

  http.delete(`${API}/doctors/:id/leaves/:leaveId`, ({ request, params }) =>
    tx((db) => {
      requireStaff(request, db, 'schedule.manage')
      db.leaves = db.leaves.filter((l) => l.id !== params.leaveId)
      return new HttpResponse(null, { status: 204 })
    }),
  ),

  // ---- Staff ----
  http.get(`${API}/staff`, ({ request }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db, 'staff.manage')
      return HttpResponse.json(db.users.filter((u) => u.clinicId === clinicId).map(publicUser))
    }),
  ),

  http.post(`${API}/staff/invite`, async ({ request }) => {
    await latency()
    const { name, email, role } = (await request.json()) as {
      name: string
      email: string
      role: 'receptionist' | 'admin'
    }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'staff.manage')
      if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase()))
        fail(409, 'VALIDATION', 'Email already used', { email: 'This email already has an account' })
      const template = db.users.find((u) => u.role === role && u.clinicId === 'cln_sunrise')!
      const inviteToken = crypto.randomUUID().replace(/-/g, '')
      const u: DbUser = {
        id: newId('usr'),
        clinicId,
        name,
        email,
        role,
        twoFactorEnabled: false,
        status: 'invited',
        permissions: template.permissions,
        password: crypto.randomUUID(),
        inviteToken,
      }
      db.users.push(u)
      const clinic = db.clinics.find((c) => c.id === clinicId)!
      notify(db, {
        clinicId,
        channel: 'email',
        recipient: email,
        template: 'staff_invite',
        text: `${clinic.name} invited you to MediSync as ${role}. Accept: ${location.origin}/auth/invite/${inviteToken}`,
      })
      return HttpResponse.json(publicUser(u))
    })
  }),

  http.patch(`${API}/staff/:id`, async ({ request, params }) => {
    await latency()
    const { status } = (await request.json()) as { status: 'active' | 'deactivated' }
    return tx((db) => {
      const { clinicId, user } = requireStaff(request, db, 'staff.manage')
      const u = db.users.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!u) fail(404, 'NOT_FOUND', 'User not found')
      if (u.id === user.id) fail(400, 'VALIDATION', 'You cannot deactivate yourself')
      u.status = status
      if (status === 'deactivated') db.sessions = db.sessions.filter((s) => s.userId !== u.id)
      if (u.doctorId) {
        const d = db.doctors.find((x) => x.id === u.doctorId)
        if (d) d.active = status === 'active'
      }
      changed(clinicId)
      return HttpResponse.json(publicUser(u))
    })
  }),

  // ---- Files: presign → PUT (XHR, progress) → confirm. Download URLs are short-lived. ----
  http.post(`${API}/files/presign`, async ({ request }) => {
    const { name, mime, size } = (await request.json()) as { name: string; mime: string; size: number }
    const allowed = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/heic',
      'image/webp',
      'image/svg+xml',
    ]
    if (!allowed.includes(mime)) fail(400, 'VALIDATION', 'Only PDF and images are allowed')
    if (size > 20 * 1024 * 1024) fail(400, 'VALIDATION', 'Files must be under 20 MB')
    const fileId = newId('file')
    return HttpResponse.json({ fileId, uploadUrl: `/mock-s3/${fileId}?name=${encodeURIComponent(name)}` })
  }),

  http.put('/mock-s3/:fileId', async ({ request, params }) => {
    const blob = await request.blob()
    await putBlob(String(params.fileId), blob)
    return new HttpResponse(null, { status: 200 })
  }),

  http.get(`${API}/files/:fileId/url`, ({ params }) =>
    HttpResponse.json({ url: `/mock-s3/${params.fileId}?sig=${Date.now().toString(36)}`, expiresInSec: 300 }),
  ),

  http.get('/mock-s3/:fileId', async ({ params }) => {
    const blob = await getBlob(String(params.fileId))
    if (!blob) {
      // Seeded demo reports have no uploaded bytes: draw them on the fly.
      const db = loadDb()
      const att = db.attachments.find((x) => x.fileId === params.fileId && x.fileId.startsWith('file_seed_'))
      if (!att) return new HttpResponse('Not found', { status: 404 })
      const svg = sampleReportSvg(
        att,
        db.patients.find((p) => p.id === att.patientId),
        db.clinics.find((c) => c.id === att.clinicId),
      )
      return new HttpResponse(svg, { headers: { 'Content-Type': 'image/svg+xml' } })
    }
    return new HttpResponse(blob, { headers: { 'Content-Type': blob.type || 'application/octet-stream' } })
  }),

  http.get(`${API}/public/files/:fileId`, async ({ params }) => {
    // Clinic logos and doctor signatures are public assets on the booking page and the Rx.
    const db = loadDb()
    const ok =
      db.clinics.some((c) => c.logoFileId === params.fileId) ||
      db.doctors.some((d) => d.signatureFileId === params.fileId)
    if (!ok) return new HttpResponse('Not found', { status: 404 })
    const blob = await getBlob(String(params.fileId))
    if (!blob) return new HttpResponse('Not found', { status: 404 })
    return new HttpResponse(blob, { headers: { 'Content-Type': blob.type } })
  }),
]
