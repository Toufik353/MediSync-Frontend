import { useState } from 'react'
import { Download, CalendarCheck, CheckCircle2, UserX, IndianRupee } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useDoctors, useReports } from '@/shared/api/queries'
import { friendlyMessage } from '@/shared/api/client'
import { useCan } from '@/shared/hooks/useCan'
import { addDays, clinicDay, downloadText, fmtDate, formatMoney, toCsv } from '@/shared/lib/utils'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  NativeSelect,
  Skeleton,
} from '@/shared/ui/primitives'
import { ErrorState, PageHeader, StatCard } from '@/shared/ui/domain'
import { usePageTitle } from '@/features/auth/session'

// Validated pair (lightness, chroma, CVD separation) for the two appointment types.
const CLINIC = '#0d9488'
const VIDEO = '#7c3aed'
const RANGES = { 7: 'Last 7 days', 30: 'Last 30 days', 90: 'Last 90 days' } as const

/** FE-031: KPIs, daily volume by type, revenue trend, per-doctor table, CSV export. */
export function ReportsPage() {
  usePageTitle('Reports')
  const can = useCan()
  const doctors = useDoctors()
  const [days, setDays] = useState<7 | 30 | 90>(30)
  const [doctorId, setDoctorId] = useState('all')
  const to = clinicDay()
  const from = addDays(to, -(days - 1))
  const q = useReports(from, to, doctorId)
  if (!can('reports.read')) return <ErrorState message="You don't have access to reports." />
  const r = q.data
  const byDay = (r?.byDay ?? []).map((d) => ({
    ...d,
    label: fmtDate(d.day, { day: 'numeric', month: 'short' }),
    rupees: d.revenue / 100,
  }))
  const showRate = r && r.appointments ? Math.round((r.noShows / r.appointments) * 100) : 0

  return (
    <div className="grid gap-4">
      <PageHeader
        title="Reports"
        actions={
          <div className="flex flex-wrap gap-2">
            <NativeSelect
              className="w-40"
              value={days}
              onChange={(e) => setDays(Number(e.target.value) as 7 | 30 | 90)}
              aria-label="Date range"
            >
              {Object.entries(RANGES).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              className="w-48"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              aria-label="Doctor"
            >
              <option value="all">All doctors</option>
              {doctors.data?.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </NativeSelect>
            <Button
              variant="outline"
              disabled={!r}
              onClick={() =>
                r &&
                downloadText(
                  `report-${from}-to-${to}.csv`,
                  toCsv(
                    r.byDay.map((d) => ({
                      day: d.day,
                      clinic_visits: d.clinic,
                      video_visits: d.video,
                      revenue_inr: d.revenue / 100,
                    })),
                  ),
                  'text/csv',
                )
              }
            >
              <Download /> CSV
            </Button>
          </div>
        }
      />
      {q.error ? (
        <ErrorState message={friendlyMessage(q.error)} onRetry={() => q.refetch()} />
      ) : !r ? (
        <Skeleton className="h-96" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Appointments" value={r.appointments} icon={<CalendarCheck />} />
            <StatCard label="Completed" value={r.completed} icon={<CheckCircle2 />} tone="success" />
            <StatCard
              label="No-shows"
              value={r.noShows}
              hint={`${showRate}% of appointments`}
              icon={<UserX />}
              tone="warning"
            />
            <StatCard label="Revenue" value={formatMoney(r.revenue)} icon={<IndianRupee />} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Appointments per day</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer>
                  <BarChart data={byDay} margin={{ left: -20, right: 8 }}>
                    <CartesianGrid vertical={false} stroke="var(--color-border)" />
                    <XAxis dataKey="label" fontSize={11} tickLine={false} axisLine={false} minTickGap={16} />
                    <YAxis fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: 'var(--color-muted)' }} />
                    <Legend
                      iconType="square"
                      formatter={(v) => <span className="text-foreground">{v}</span>}
                    />
                    <Bar
                      dataKey="clinic"
                      name="In clinic"
                      stackId="a"
                      fill={CLINIC}
                      stroke="#fff"
                      strokeWidth={1}
                    />
                    <Bar
                      dataKey="video"
                      name="Video"
                      stackId="a"
                      fill={VIDEO}
                      radius={[4, 4, 0, 0]}
                      stroke="#fff"
                      strokeWidth={1}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Revenue per day (₹)</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer>
                  <LineChart data={byDay} margin={{ left: -10, right: 8 }}>
                    <CartesianGrid vertical={false} stroke="var(--color-border)" />
                    <XAxis dataKey="label" fontSize={11} tickLine={false} axisLine={false} minTickGap={16} />
                    <YAxis fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip formatter={(v: number) => `₹${v.toLocaleString('en-IN')}`} />
                    <Line
                      type="linear"
                      dataKey="rupees"
                      name="Revenue"
                      stroke={CLINIC}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>By doctor</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground uppercase">
                  <tr>
                    <th className="py-2">Doctor</th>
                    <th className="text-right">Appointments</th>
                    <th className="text-right">Completed</th>
                    <th className="text-right">No-shows</th>
                    <th className="text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {r.perDoctor.map((d) => (
                    <tr key={d.doctorId} className="border-t tabular-nums">
                      <td className="py-2">{d.name}</td>
                      <td className="text-right">{d.appointments}</td>
                      <td className="text-right">{d.completed}</td>
                      <td className="text-right">{d.noShows}</td>
                      <td className="text-right">{formatMoney(d.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
