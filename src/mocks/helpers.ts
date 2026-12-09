import { HttpResponse, delay } from 'msw'
import type { AppointmentWithRefs, NotificationRow, Patient, Permission, Slot } from '@/shared/api/types'
import { ageFrom, clinicDay, istInstant } from '@/shared/lib/utils'
import { publish } from '@/shared/lib/realtime'
import { newId, type Db, type DbUser } from './seed'

export const API = '/api'

export function fail(status: number, code: string, message: string, fields?: Record<string, string>): never {
  throw HttpResponse.json(
    { code, message, fields, requestId: Math.random().toString(36).slice(2, 10) },
    { status },
  )
}

export const latency = () => delay(120 + Math.random() * 180)

// --- refresh "cookies" ---
// The real backend sets an httpOnly SameSite cookie. The mock keeps it in sessionStorage instead, which is
// per tab: that lets one browser run reception, doctor and patient side by side for the demo.
export function setCookie(name: string, value: string) {
  sessionStorage.setItem(name, value)
}
export function clearCookie(name: string) {
  sessionStorage.removeItem(name)
}
export function getCookie(name: string) {
  return sessionStorage.getItem(name) ?? undefined
}

export const STAFF_COOKIE = 'ms_staff_rt'
export const PATIENT_COOKIE = 'ms_patient_rt'
const ACCESS_TTL = 15 * 60_000

export function issueSession(
  db: Db,
  kind: 'staff' | 'patient',
  props: { userId?: string; phone?: string; clinicId?: string },
) {
  const token = `at_${crypto.randomUUID()}`
  const refresh = `rt_${crypto.randomUUID()}`
  db.sessions = db.sessions.filter((s) => s.exp > Date.now() - 7 * 86400_000)
  db.sessions.push({ token, kind, ...props, exp: Date.now() + ACCESS_TTL, refresh })
  setCookie(kind === 'staff' ? STAFF_COOKIE : PATIENT_COOKIE, refresh)
  return token
}

export function rotateFromCookie(db: Db, kind: 'staff' | 'patient') {
  const rt = getCookie(kind === 'staff' ? STAFF_COOKIE : PATIENT_COOKIE)
  if (!rt) return null
  const s = db.sessions.find((x) => x.refresh === rt && x.kind === kind)
  if (!s) return null
  s.token = `at_${crypto.randomUUID()}`
  s.exp = Date.now() + ACCESS_TTL
  return s
}

function bearer(request: Request) {
  return request.headers.get('Authorization')?.replace('Bearer ', '') ?? ''
}

export function publicUser(u: DbUser) {
  const { password: _p, totpSecret: _t, backupCodes: _b, inviteToken: _i, ...rest } = u
  return rest
}

export function requireStaff(request: Request, db: Db, perm?: Permission) {
  const s = db.sessions.find((x) => x.token === bearer(request) && x.kind === 'staff')
  if (!s || s.exp < Date.now()) fail(401, 'UNAUTHENTICATED', 'Session expired')
  const user = db.users.find((u) => u.id === s.userId)
  if (!user || user.status !== 'active') fail(401, 'UNAUTHENTICATED', 'Session expired')
  if (perm && !user.permissions.includes(perm)) fail(403, 'FORBIDDEN', 'Not allowed')
  return { user, clinicId: user.clinicId ?? '' }
}

export function requireWritable(db: Db, clinicId: string) {
  const c = db.clinics.find((x) => x.id === clinicId)
  if (c?.plan.status === 'read_only') fail(403, 'READ_ONLY', 'Clinic is read-only')
}

export function requirePatient(request: Request, db: Db) {
  const s = db.sessions.find((x) => x.token === bearer(request) && x.kind === 'patient')
  if (!s || s.exp < Date.now()) fail(401, 'UNAUTHENTICATED', 'Session expired')
  return { phone: s.phone!, clinicId: s.clinicId! }
}

export function patientsForPhone(db: Db, clinicId: string, phone: string) {
  return db.patients.filter((p) => p.clinicId === clinicId && p.phone === phone).map(withAge)
}

export function withAge(p: Patient): Patient {
  return { ...p, ageYears: p.dob ? ageFrom(p.dob) : p.ageYears }
}

export function withRefs(db: Db, id: string): AppointmentWithRefs {
  const a = db.appointments.find((x) => x.id === id)!
  const p = withAge(db.patients.find((x) => x.id === a.patientId)!)
  const d = db.doctors.find((x) => x.id === a.doctorId)!
  return {
    ...a,
    patient: {
      id: p.id,
      name: p.name,
      phone: p.phone,
      gender: p.gender,
      ageYears: p.ageYears,
      dob: p.dob,
      allergies: p.allergies,
    },
    doctor: { id: d.id, name: d.name, specialty: d.specialty, color: d.color },
  }
}

export function maskForRole(user: DbUser, a: AppointmentWithRefs): AppointmentWithRefs {
  if (user.permissions.includes('patient.phone.full')) return a
  const digits = a.patient.phone.replace(/\D/g, '')
  return { ...a, patient: { ...a.patient, phone: `+${digits.slice(0, 2)} ••••• ${digits.slice(-4)}` } }
}

export function weekdayOf(day: string) {
  return new Date(`${day}T12:00:00+05:30`).getUTCDay()
}

export function slotsFor(
  db: Db,
  doctorId: string,
  day: string,
  type?: 'clinic' | 'video',
  ignoreHoldId?: string,
): Slot[] {
  const blocks = (db.schedules[doctorId] ?? []).filter((b) => b.weekday === weekdayOf(day))
  if (db.leaves.some((l) => l.doctorId === doctorId && l.from <= day && l.to >= day)) return []
  const taken = db.appointments.filter(
    (a) => a.doctorId === doctorId && a.status !== 'cancelled' && clinicDay(a.start) === day,
  )
  const holds = db.holds.filter(
    (h) => h.doctorId === doctorId && h.expiresAt > Date.now() && h.id !== ignoreHoldId,
  )
  const now = Date.now()
  const out: Slot[] = []
  for (const b of blocks) {
    if (type && b.mode !== 'both' && b.mode !== type) continue
    let t = istInstant(day, b.start).getTime()
    const end = istInstant(day, b.end).getTime()
    while (t + b.slotMinutes * 60_000 <= end) {
      const s = new Date(t).toISOString()
      const e = new Date(t + b.slotMinutes * 60_000).toISOString()
      const busy = taken.some((a) => a.start === s) || holds.some((h) => h.start === s)
      if (t > now) out.push({ start: s, end: e, available: !busy })
      t += b.slotMinutes * 60_000
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start))
}

export function nextToken(db: Db, clinicId: string, doctorId: string) {
  const k = `token:${clinicId}:${clinicDay()}:${doctorId}`
  db.counters[k] = (db.counters[k] ?? 0) + 1
  return db.counters[k]!
}

export function notify(
  db: Db,
  row: Omit<NotificationRow, 'id' | 'createdAt' | 'status'> & { status?: NotificationRow['status'] },
) {
  db.notifications.unshift({
    id: newId('ntf'),
    createdAt: new Date().toISOString(),
    status: 'delivered',
    ...row,
  })
  db.notifications = db.notifications.slice(0, 300)
  setTimeout(() => publish({ type: 'notifications.changed' }), 50)
}

export function changed(clinicId: string, appointmentId?: string) {
  setTimeout(() => {
    publish({ type: 'appointments.changed', clinicId, appointmentId })
    publish({ type: 'queue.changed', clinicId })
  }, 30)
}

export const otpCode = () => String(Math.floor(100000 + Math.random() * 900000))
