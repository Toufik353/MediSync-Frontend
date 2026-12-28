import { http, HttpResponse } from 'msw'
import { tx, resetDb, loadDb } from '../db'
import type { Db } from '../seed'
import { clearBlobs } from '../blobStore'
import { API, changed, fail, latency, notify, requireStaff } from '../helpers'
import type { PlanState, ReportsSummary } from '@/shared/api/types'
import { addDays, clinicDay, formatMoney } from '@/shared/lib/utils'
import { publish } from '@/shared/lib/realtime'

const PLANS: Record<PlanState['plan'], { price: number; doctorLimit: number }> = {
  trial: { price: 0, doctorLimit: 2 },
  solo: { price: 99900, doctorLimit: 1 },
  clinic: { price: 249900, doctorLimit: 5 },
  multi: { price: 599900, doctorLimit: 15 },
}

export const businessHandlers = [
  http.get(`${API}/payments`, ({ request }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db, 'payment.read')
      const url = new URL(request.url)
      const from = url.searchParams.get('from') ?? addDays(clinicDay(), -30)
      const to = url.searchParams.get('to') ?? clinicDay()
      return HttpResponse.json(
        db.payments
          .filter(
            (p) => p.clinicId === clinicId && clinicDay(p.createdAt) >= from && clinicDay(p.createdAt) <= to,
          )
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((p) => ({ ...p, patientName: db.patients.find((x) => x.id === p.patientId)?.name ?? '—' })),
      )
    }),
  ),

  http.get(`${API}/payments/:id/receipt`, ({ request, params }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db, 'payment.read')
      const idx = db.payments.findIndex((x) => x.id === params.id && x.clinicId === clinicId)
      if (idx === -1) fail(404, 'NOT_FOUND', 'Payment not found')
      const p = db.payments[idx]!
      const clinic = db.clinics.find((c) => c.id === clinicId)!
      const prefix = clinic.slug.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 3).padEnd(3, 'X')
      const receiptNo = `${prefix}/26-27/${String(idx + 1).padStart(6, '0')}`
      return HttpResponse.json({
        paymentId: p.id,
        receiptNo,
        gstExempt: true,
        html: '',
      })
    }),
  ),

  http.post(`${API}/payments/:id/refund`, async ({ request, params }) => {
    await latency()
    const { amount, reason } = (await request.json()) as { amount: number; reason?: string }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'payment.refund')
      const p = db.payments.find((x) => x.id === params.id && x.clinicId === clinicId)
      if (!p) fail(404, 'NOT_FOUND', 'Payment not found')
      const max = p.amount - p.refundedAmount
      if (amount <= 0 || amount > max)
        fail(400, 'VALIDATION', `Refund must be between ₹1 and ${formatMoney(max)}`, {
          amount: 'Invalid amount',
        })
      p.refundedAmount += amount
      p.refundStatus = p.refundedAmount >= p.amount ? 'full' : 'partial'
      const a = db.appointments.find((x) => x.id === p.appointmentId)
      if (a) a.paymentStatus = p.refundStatus === 'full' ? 'refunded' : 'partially_refunded'
      const pt = db.patients.find((x) => x.id === p.patientId)
      if (pt)
        notify(db, {
          clinicId,
          channel: 'whatsapp',
          recipient: pt.phone,
          template: 'refund_issued',
          text: `A refund of ${formatMoney(amount)} has been issued${reason ? ` (${reason})` : ''}. It reaches your account in 5–7 working days.`,
        })
      changed(clinicId)
      return HttpResponse.json(p)
    })
  }),

  http.get(`${API}/reports/summary`, ({ request }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db, 'reports.read')
      const url = new URL(request.url)
      const from = url.searchParams.get('from') ?? addDays(clinicDay(), -29)
      const to = url.searchParams.get('to') ?? clinicDay()
      const doctorId = url.searchParams.get('doctorId')
      const appts = db.appointments.filter(
        (a) =>
          a.clinicId === clinicId &&
          clinicDay(a.start) >= from &&
          clinicDay(a.start) <= to &&
          a.status !== 'cancelled' &&
          (!doctorId || doctorId === 'all' || a.doctorId === doctorId),
      )
      const pays = db.payments.filter(
        (p) =>
          p.clinicId === clinicId && p.status === 'captured' && appts.some((a) => a.id === p.appointmentId),
      )
      const revenueOf = (ids: Set<string>) =>
        pays
          .filter((p) => ids.has(p.appointmentId ?? ''))
          .reduce((s, p) => s + p.amount - p.refundedAmount, 0)
      const days: ReportsSummary['byDay'] = []
      for (let d = from; d <= to; d = addDays(d, 1)) {
        const list = appts.filter((a) => clinicDay(a.start) === d)
        days.push({
          day: d,
          clinic: list.filter((a) => a.type === 'clinic').length,
          video: list.filter((a) => a.type === 'video').length,
          revenue: revenueOf(new Set(list.map((a) => a.id))),
        })
      }
      const perDoctor = db.doctors
        .filter((d) => d.clinicId === clinicId)
        .map((d) => {
          const list = appts.filter((a) => a.doctorId === d.id)
          return {
            doctorId: d.id,
            name: d.name,
            appointments: list.length,
            completed: list.filter((a) => a.status === 'completed').length,
            noShows: list.filter((a) => a.status === 'no_show').length,
            revenue: revenueOf(new Set(list.map((a) => a.id))),
          }
        })
      const summary: ReportsSummary = {
        appointments: appts.length,
        completed: appts.filter((a) => a.status === 'completed').length,
        noShows: appts.filter((a) => a.status === 'no_show').length,
        revenue: revenueOf(new Set(appts.map((a) => a.id))),
        byDay: days,
        perDoctor,
      }
      return HttpResponse.json(summary)
    }),
  ),

  http.get(`${API}/billing`, ({ request }) =>
    tx((db) => {
      const { clinicId } = requireStaff(request, db, 'billing.manage')
      const c = db.clinics.find((x) => x.id === clinicId)!
      const invoices =
        c.plan.plan === 'trial'
          ? []
          : [1, 2, 3].map((i) => ({
              id: `INV-${2026}${String(12 - i).padStart(2, '0')}-${c.id.slice(-4).toUpperCase()}`,
              date: addDays(clinicDay(), -30 * i + 8),
              amount: PLANS[c.plan.plan].price,
              status: 'paid',
            }))
      return HttpResponse.json({
        plan: c.plan,
        plans: PLANS,
        invoices,
        doctors: db.doctors.filter((d) => d.clinicId === clinicId && d.active).length,
      })
    }),
  ),

  http.post(`${API}/billing/subscribe`, async ({ request }) => {
    await latency()
    const { plan, outcome } = (await request.json()) as {
      plan: Exclude<PlanState['plan'], 'trial'>
      outcome: 'success' | 'failure'
    }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'billing.manage')
      const c = db.clinics.find((x) => x.id === clinicId)!
      if (outcome === 'failure') {
        c.plan = { ...c.plan, status: c.plan.status === 'trialing' ? 'trialing' : 'payment_failed' }
        fail(402, 'PAYMENT_FAILED', 'Payment failed. No money was taken.')
      }
      c.plan = {
        plan,
        status: 'active',
        doctorLimit: PLANS[plan].doctorLimit,
        renewsAt: addDays(clinicDay(), 30),
        trialEndsAt: null,
      }
      return HttpResponse.json(c.plan)
    })
  }),

  /** Demo helper: switch plan state to see the trial / payment-failed / read-only banners. */
  http.post(`${API}/billing/simulate`, async ({ request }) => {
    const { status } = (await request.json()) as { status: PlanState['status'] }
    return tx((db) => {
      const { clinicId } = requireStaff(request, db, 'billing.manage')
      const c = db.clinics.find((x) => x.id === clinicId)!
      c.plan = {
        ...c.plan,
        status,
        trialEndsAt: status === 'trialing' ? addDays(clinicDay(), 5) : c.plan.trialEndsAt,
      }
      return HttpResponse.json(c.plan)
    })
  }),

  // ---- Super admin (no clinical data) ----
  http.get(`${API}/admin/clinics`, ({ request }) =>
    tx((db) => {
      requireStaff(request, db, 'platform.admin')
      const since = addDays(clinicDay(), -30)
      return HttpResponse.json(
        db.clinics.map((c) => ({
          id: c.id,
          name: c.name,
          city: c.city,
          plan: c.plan,
          doctors: db.doctors.filter((d) => d.clinicId === c.id && d.active).length,
          appointments30d: db.appointments.filter((a) => a.clinicId === c.id && clinicDay(a.start) >= since)
            .length,
          videoCalls30d:
            db.appointments.filter(
              (a) => a.clinicId === c.id && a.type === 'video' && clinicDay(a.start) >= since,
            ).length + db.callStats.filter((s) => s.clinicId === c.id).length,
          createdAt: c.createdAt,
        })),
      )
    }),
  ),

  http.post(`${API}/admin/clinics/:id/:action`, async ({ request, params }) => {
    await latency()
    return tx((db) => {
      requireStaff(request, db, 'platform.admin')
      const c = db.clinics.find((x) => x.id === params.id)
      if (!c) fail(404, 'NOT_FOUND', 'Clinic not found')
      if (params.action === 'extend-trial')
        c.plan = {
          ...c.plan,
          plan: 'trial',
          status: 'trialing',
          trialEndsAt: addDays(
            c.plan.trialEndsAt && c.plan.trialEndsAt > clinicDay() ? c.plan.trialEndsAt : clinicDay(),
            14,
          ),
        }
      else if (params.action === 'suspend') c.plan = { ...c.plan, status: 'read_only' }
      else if (params.action === 'reactivate')
        c.plan = { ...c.plan, status: 'active', renewsAt: addDays(clinicDay(), 30) }
      return HttpResponse.json(c.plan)
    })
  }),

  http.get(`${API}/admin/video-quality`, ({ request }) =>
    tx((db) => {
      requireStaff(request, db, 'platform.admin')
      return HttpResponse.json(
        db.clinics.map((c) => {
          const s = db.callStats.filter((x) => x.clinicId === c.id)
          return {
            clinicId: c.id,
            clinicName: c.name,
            calls: s.length,
            successRate: s.length ? Math.round((s.filter((x) => x.ok).length / s.length) * 1000) / 10 : 0,
            avgRttMs: s.length ? Math.round(s.reduce((a, x) => a + x.rttMs, 0) / s.length) : 0,
            reconnects: s.reduce((a, x) => a + x.reconnects, 0),
          }
        }),
      )
    }),
  ),

  // ---- Dev-only message inbox (FE-038) ----
  // Admin and support accounts only, like the real dev-only route.
  http.get(`${API}/dev/notifications`, ({ request }) => {
    const q = (new URL(request.url).searchParams.get('q') ?? '').toLowerCase().replace(/\s/g, '')
    const db = loadDb()
    requireDevAdmin(request, db)
    return HttpResponse.json(
      db.notifications
        .filter((n) => !q || n.recipient.toLowerCase().replace(/\s/g, '').includes(q))
        .slice(0, 100),
    )
  }),

  http.post(`${API}/dev/reset`, async ({ request }) => {
    requireDevAdmin(request, loadDb())
    resetDb()
    await clearBlobs()
    sessionStorage.clear()
    publish({ type: 'session.logout', kind: 'all' })
    return new HttpResponse(null, { status: 204 })
  }),

  /** Send the 24h / 1h reminders now (the backend would do this on a schedule). */
  http.post(`${API}/dev/run-reminders`, ({ request }) =>
    tx((db) => {
      requireDevAdmin(request, db)
      let count = 0
      for (const a of db.appointments.filter(
        (x) => x.status === 'booked' && new Date(x.start).getTime() > Date.now(),
      )) {
        const c = db.clinics.find((x) => x.id === a.clinicId)!
        const hrs = (new Date(a.start).getTime() - Date.now()) / 3600_000
        const kind =
          hrs <= 1.5 && c.settings.reminder1h ? '1h' : hrs <= 26 && c.settings.reminder24h ? '24h' : null
        if (!kind) continue
        const p = db.patients.find((x) => x.id === a.patientId)!
        notify(db, {
          clinicId: c.id,
          channel: 'whatsapp',
          recipient: p.phone,
          template: `reminder_${kind}`,
          text: `Reminder: your appointment at ${c.name} is ${kind === '1h' ? 'in about an hour' : 'tomorrow'}.`,
        })
        count++
      }
      return HttpResponse.json({ sent: count })
    }),
  ),
]

function requireDevAdmin(request: Request, db: Db) {
  const { user } = requireStaff(request, db)
  if (user.role !== 'admin' && user.role !== 'superadmin')
    fail(403, 'FORBIDDEN', 'The message inbox is for clinic admins')
}
