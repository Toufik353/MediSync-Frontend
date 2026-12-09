import { Navigate } from 'react-router'
import { useAppointments, useDoctors } from '@/shared/api/queries'
import { clinicDay } from '@/shared/lib/utils'
import { Logo, PageSkeleton } from '@/shared/ui/domain'
import { useStaffBootstrap, usePageTitle } from '@/features/auth/session'
import { useEffect, useState } from 'react'

/** TV display mode: token numbers only, never names. */
export function ReceptionTvPage() {
  usePageTitle('Queue display')
  const boot = useStaffBootstrap()
  if (boot === 'loading') return <PageSkeleton />
  if (boot === 'anonymous') return <Navigate to="/auth/login?next=/clinic/reception/tv" replace />
  return <Board />
}

function Board() {
  const today = clinicDay()
  const q = useAppointments(today, today, 'all', 30_000)
  const doctors = useDoctors()
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  const list = q.data ?? []
  const active = doctors.data?.filter((d) => d.active) ?? []
  return (
    <div className="min-h-screen bg-slate-950 p-8 text-white">
      <div className="mb-8 flex items-center justify-between">
        <Logo className="text-2xl [&_svg]:size-10" />
        <div className="text-3xl font-light tabular-nums">
          {new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: 'numeric',
            minute: '2-digit',
          }).format(now)}
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        {active.map((d) => {
          const mine = list.filter((a) => a.doctorId === d.id)
          const current = mine.find((a) => a.status === 'in_consultation')
          const next = mine
            .filter((a) => a.status === 'checked_in' && a.token)
            .sort((a, b) => (a.token ?? 0) - (b.token ?? 0))
          return (
            <section key={d.id} className="rounded-2xl bg-slate-900 p-6" aria-live="polite">
              <h2 className="text-xl text-slate-300">{d.name}</h2>
              <div className="mt-4 flex items-end gap-6">
                <div>
                  <div className="text-sm uppercase tracking-widest text-teal-400">Now serving</div>
                  <div className="text-9xl font-bold tabular-nums text-teal-300">{current?.token ?? '—'}</div>
                </div>
                <div>
                  <div className="text-sm uppercase tracking-widest text-slate-400">Next</div>
                  <div className="mt-2 flex flex-wrap gap-3">
                    {next.slice(0, 5).map((a) => (
                      <span
                        key={a.id}
                        className="rounded-lg bg-slate-800 px-4 py-2 text-4xl font-semibold tabular-nums"
                      >
                        {a.token}
                      </span>
                    ))}
                    {!next.length && <span className="text-2xl text-slate-500">No one waiting</span>}
                  </div>
                </div>
              </div>
            </section>
          )
        })}
      </div>
      <p className="mt-10 text-center text-lg text-slate-400">
        Please wait for your token number to be called.
      </p>
    </div>
  )
}
