import { http, HttpResponse } from 'msw'
import { tx } from '../db'
import { DEMO_TOTP, defaultSettings, newId, type DbUser } from '../seed'
import {
  API,
  STAFF_COOKIE,
  clearCookie,
  fail,
  getCookie,
  issueSession,
  latency,
  notify,
  publicUser,
  requireStaff,
  rotateFromCookie,
} from '../helpers'
import { addDays, clinicDay } from '@/shared/lib/utils'

type Body = Record<string, string>

const needs2fa = (u: DbUser) => u.role === 'doctor' || u.role === 'admin' || u.role === 'superadmin'

/** In the mock, any authenticator is replaced by a fixed demo code (shown on the 2FA screens). */
const codeOk = (u: DbUser, code: string) => code === DEMO_TOTP || !!u.backupCodes?.includes(code)

export const authHandlers = [
  http.post(`${API}/auth/login`, async ({ request }) => {
    await latency()
    const { email, password } = (await request.json()) as Body
    return tx((db) => {
      const u = db.users.find((x) => x.email.toLowerCase() === String(email).toLowerCase())
      if (!u || u.password !== password) fail(401, 'INVALID_CREDENTIALS', 'Invalid credentials')
      if (u.status === 'deactivated') fail(403, 'FORBIDDEN', 'Account deactivated')
      if (u.twoFactorEnabled || needs2fa(u)) {
        const challengeId = newId('chl')
        db.challenges.push({ id: challengeId, userId: u.id, exp: Date.now() + 10 * 60_000 })
        return HttpResponse.json(
          u.twoFactorEnabled
            ? { twoFactorRequired: true, challengeId }
            : { twoFactorSetupRequired: true, challengeId },
        )
      }
      const accessToken = issueSession(db, 'staff', { userId: u.id })
      return HttpResponse.json({ accessToken, user: publicUser(u) })
    })
  }),

  http.post(`${API}/auth/2fa/verify`, async ({ request }) => {
    await latency()
    const { challengeId, code } = (await request.json()) as Body
    return tx((db) => {
      const c = db.challenges.find((x) => x.id === challengeId && x.exp > Date.now())
      if (!c) fail(401, 'OTP_EXPIRED', 'Challenge expired')
      const u = db.users.find((x) => x.id === c.userId)!
      if (!codeOk(u, code)) fail(400, 'INVALID_OTP', 'Invalid code')
      if (u.backupCodes?.includes(code)) u.backupCodes = u.backupCodes.filter((b) => b !== code)
      db.challenges = db.challenges.filter((x) => x.id !== challengeId)
      const accessToken = issueSession(db, 'staff', { userId: u.id })
      return HttpResponse.json({ accessToken, user: publicUser(u) })
    })
  }),

  http.post(`${API}/auth/2fa/setup/start`, async ({ request }) => {
    await latency()
    const { challengeId } = (await request.json()) as Body
    return tx((db) => {
      const c = db.challenges.find((x) => x.id === challengeId && x.exp > Date.now())
      if (!c) fail(401, 'OTP_EXPIRED', 'Challenge expired')
      const u = db.users.find((x) => x.id === c.userId)!
      const secret = 'JBSWY3DPEHPK3PXP'
      u.totpSecret = secret
      const otpauthUri = `otpauth://totp/MediSync:${encodeURIComponent(u.email)}?secret=${secret}&issuer=MediSync`
      return HttpResponse.json({ otpauthUri, secret })
    })
  }),

  http.post(`${API}/auth/2fa/setup/verify`, async ({ request }) => {
    await latency()
    const { challengeId, code } = (await request.json()) as Body
    return tx((db) => {
      const c = db.challenges.find((x) => x.id === challengeId && x.exp > Date.now())
      if (!c) fail(401, 'OTP_EXPIRED', 'Challenge expired')
      const u = db.users.find((x) => x.id === c.userId)!
      if (!codeOk(u, code)) fail(400, 'INVALID_OTP', 'Invalid code')
      u.twoFactorEnabled = true
      u.backupCodes = Array.from({ length: 10 }, () => Math.random().toString(36).slice(2, 10).toUpperCase())
      db.challenges = db.challenges.filter((x) => x.id !== challengeId)
      const accessToken = issueSession(db, 'staff', { userId: u.id })
      return HttpResponse.json({ accessToken, user: publicUser(u), backupCodes: u.backupCodes })
    })
  }),

  http.post(`${API}/auth/refresh`, async () => {
    await latency()
    return tx((db) => {
      const s = rotateFromCookie(db, 'staff')
      if (!s) fail(401, 'UNAUTHENTICATED', 'No session')
      const u = db.users.find((x) => x.id === s.userId)
      if (!u || u.status !== 'active') fail(401, 'UNAUTHENTICATED', 'No session')
      return HttpResponse.json({ accessToken: s.token, user: publicUser(u) })
    })
  }),

  http.post(`${API}/auth/logout`, async () => {
    const rt = getCookie(STAFF_COOKIE)
    tx((db) => {
      db.sessions = db.sessions.filter((s) => s.refresh !== rt)
    })
    clearCookie(STAFF_COOKIE)
    return new HttpResponse(null, { status: 204 })
  }),

  http.post(`${API}/auth/unlock`, async ({ request }) => {
    await latency()
    const { password } = (await request.json()) as Body
    return tx((db) => {
      const { user } = requireStaff(request, db)
      if (user.password !== password) fail(401, 'INVALID_CREDENTIALS', 'Wrong password')
      return new HttpResponse(null, { status: 204 })
    })
  }),

  http.get(`${API}/auth/me`, ({ request }) =>
    tx((db) => HttpResponse.json(publicUser(requireStaff(request, db).user))),
  ),

  http.get(`${API}/auth/sessions`, ({ request }) =>
    tx((db) => {
      const { user } = requireStaff(request, db)
      const currentRt = getCookie(STAFF_COOKIE)
      const now = Date.now()
      const sessions = db.sessions
        .filter((s) => s.kind === 'staff' && s.userId === user.id && s.exp > now)
        .map((s) => ({
          id: s.refresh,
          userAgent: navigator.userAgent,
          ip: '127.0.0.1',
          createdAt: new Date(s.exp - 12 * 3600_000).toISOString(),
          lastUsedAt: new Date().toISOString(),
          expiresAt: new Date(s.exp).toISOString(),
          current: s.refresh === currentRt,
        }))
      return HttpResponse.json({ sessions })
    }),
  ),

  http.delete(`${API}/auth/sessions/:id`, ({ request, params }) =>
    tx((db) => {
      const { user } = requireStaff(request, db)
      const id = String(params.id)
      const exists = db.sessions.some((s) => s.kind === 'staff' && s.userId === user.id && s.refresh === id)
      if (!exists) fail(404, 'NOT_FOUND', 'Session not found')
      db.sessions = db.sessions.filter((s) => s.refresh !== id)
      if (id === getCookie(STAFF_COOKIE)) clearCookie(STAFF_COOKIE)
      return new HttpResponse(null, { status: 204 })
    }),
  ),

  http.delete(`${API}/auth/sessions`, ({ request }) =>
    tx((db) => {
      const { user } = requireStaff(request, db)
      db.sessions = db.sessions.filter((s) => !(s.kind === 'staff' && s.userId === user.id))
      clearCookie(STAFF_COOKIE)
      return new HttpResponse(null, { status: 204 })
    }),
  ),

  http.post(`${API}/auth/forgot`, async ({ request }) => {
    await latency()
    const { email } = (await request.json()) as Body
    tx((db) => {
      const u = db.users.find((x) => x.email.toLowerCase() === String(email).toLowerCase())
      if (!u) return // never reveal whether an account exists
      const token = crypto.randomUUID().replace(/-/g, '')
      db.resetTokens.push({ token, userId: u.id, exp: Date.now() + 30 * 60_000 })
      notify(db, {
        clinicId: u.clinicId,
        channel: 'email',
        recipient: u.email,
        template: 'password_reset',
        text: `Reset your MediSync password: ${location.origin}/auth/reset/${token} (valid 30 minutes)`,
      })
    })
    return new HttpResponse(null, { status: 204 })
  }),

  http.post(`${API}/auth/reset`, async ({ request }) => {
    await latency()
    const { token, password } = (await request.json()) as Body
    return tx((db) => {
      const r = db.resetTokens.find((x) => x.token === token && x.exp > Date.now())
      if (!r) fail(400, 'OTP_EXPIRED', 'Reset link expired')
      const u = db.users.find((x) => x.id === r.userId)!
      u.password = password
      db.resetTokens = db.resetTokens.filter((x) => x.token !== token)
      return new HttpResponse(null, { status: 204 })
    })
  }),

  http.get(`${API}/auth/invite/:token`, ({ params }) =>
    tx((db) => {
      const u = db.users.find((x) => x.inviteToken === params.token && x.status === 'invited')
      if (!u) fail(404, 'NOT_FOUND', 'Invite not found or already used')
      const clinic = db.clinics.find((c) => c.id === u.clinicId)
      return HttpResponse.json({ name: u.name, email: u.email, role: u.role, clinicName: clinic?.name })
    }),
  ),

  http.post(`${API}/auth/invite/:token/accept`, async ({ request, params }) => {
    await latency()
    const { password } = (await request.json()) as Body
    return tx((db) => {
      const u = db.users.find((x) => x.inviteToken === params.token && x.status === 'invited')
      if (!u) fail(404, 'NOT_FOUND', 'Invite not found or already used')
      u.password = password
      u.status = 'active'
      u.inviteToken = null
      if (needs2fa(u)) {
        const challengeId = newId('chl')
        db.challenges.push({ id: challengeId, userId: u.id, exp: Date.now() + 10 * 60_000 })
        return HttpResponse.json({ twoFactorSetupRequired: true, challengeId })
      }
      const accessToken = issueSession(db, 'staff', { userId: u.id })
      return HttpResponse.json({ accessToken, user: publicUser(u) })
    })
  }),

  /** Clinic sign-up from the landing page: creates the clinic on a 14-day trial and its admin. */
  http.post(`${API}/auth/signup`, async ({ request }) => {
    await latency()
    const { clinicName, name, email, password, phone, city } = (await request.json()) as Body
    return tx((db) => {
      if (db.users.some((u) => u.email.toLowerCase() === String(email).toLowerCase()))
        fail(409, 'VALIDATION', 'Email already registered', { email: 'This email is already registered' })
      const clinicId = newId('cln')
      let slug = String(clinicName)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 30)
      if (db.clinics.some((c) => c.slug === slug)) slug = `${slug}-${Math.random().toString(36).slice(2, 5)}`
      db.clinics.push({
        id: clinicId,
        slug,
        name: clinicName!,
        phone: phone ?? '',
        email: email!,
        address: '',
        city: city ?? '',
        onboardingStep: 0,
        onboardingDone: false,
        plan: {
          plan: 'trial',
          status: 'trialing',
          trialEndsAt: addDays(clinicDay(), 14),
          doctorLimit: 2,
          renewsAt: null,
        },
        settings: defaultSettings(),
        createdAt: new Date().toISOString(),
      })
      const admin = db.users.find((u) => u.role === 'admin')!
      const user: DbUser = {
        id: newId('usr'),
        clinicId,
        name: name!,
        email: email!,
        role: 'admin',
        twoFactorEnabled: false,
        status: 'active',
        permissions: admin.permissions,
        password: password!,
      }
      db.users.push(user)
      const challengeId = newId('chl')
      db.challenges.push({ id: challengeId, userId: user.id, exp: Date.now() + 10 * 60_000 })
      return HttpResponse.json({ twoFactorSetupRequired: true, challengeId })
    })
  }),
]
