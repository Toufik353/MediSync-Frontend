import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { LogOut, Building2, Video, Activity } from 'lucide-react'
import type { PlatformClinic } from '@/shared/api/types'
import { useAdminClinicAction, useAdminClinics, useVideoQuality } from '@/shared/api/queries'
import { friendlyMessage, toastError } from '@/shared/api/client'
import { fmtDate } from '@/shared/lib/utils'
import { useStaffSession } from '@/shared/stores/session'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/primitives'
import { ConfirmDialog } from '@/shared/ui/overlays'
import { ErrorState, Logo, PageSkeleton, StatCard } from '@/shared/ui/domain'
import { DataTable, type PermColumn } from '@/shared/ui/DataTable'
import { staffLogout, usePageTitle, useStaffBootstrap } from '@/features/auth/session'

/** FE-034: platform admin — clinics, trials, suspension and call quality. Never shows clinical data. */
export function AdminPage() {
  usePageTitle('Platform admin')
  const boot = useStaffBootstrap()
  const user = useStaffSession((s) => s.user)
  if (boot === 'loading') return <PageSkeleton />
  if (boot === 'anonymous' || !user) return <Navigate to="/auth/login?next=/admin" replace />
  if (!user.permissions.includes('platform.admin')) return <Navigate to="/clinic" replace />
  return <Admin />
}

function Admin() {
  const nav = useNavigate()
  const clinics = useAdminClinics()
  const vq = useVideoQuality()
  const act = useAdminClinicAction()
  const [suspend, setSuspend] = useState<PlatformClinic | null>(null)
  const run = (id: string, action: 'extend-trial' | 'suspend' | 'reactivate', msg: string) =>
    act.mutate(
      { id, action },
      { onSuccess: () => (toast.success(msg), setSuspend(null)), onError: toastError },
    )

  const list = clinics.data ?? []
  const columns: PermColumn<PlatformClinic>[] = [
    {
      header: 'Clinic',
      cell: ({ row: { original: c } }) => (
        <div>
          <div className="font-medium">{c.name}</div>
          <div className="text-xs text-muted-foreground">
            {c.city} · since {fmtDate(c.createdAt)}
          </div>
        </div>
      ),
    },
    { header: 'Plan', cell: ({ row: { original: c } }) => <span className="capitalize">{c.plan.plan}</span> },
    {
      header: 'Status',
      cell: ({ row: { original: c } }) => (
        <Badge
          variant={c.plan.status === 'active' ? 'success' : c.plan.status === 'trialing' ? 'info' : 'danger'}
        >
          {c.plan.status === 'trialing' && c.plan.trialEndsAt
            ? `Trial to ${fmtDate(c.plan.trialEndsAt)}`
            : c.plan.status.replace('_', ' ')}
        </Badge>
      ),
    },
    { header: 'Doctors', cell: ({ row }) => row.original.doctors },
    { header: 'Appts (30d)', cell: ({ row }) => row.original.appointments30d },
    { header: 'Video (30d)', cell: ({ row }) => row.original.videoCalls30d },
    {
      id: 'actions',
      header: '',
      cell: ({ row: { original: c } }) => (
        <div className="flex justify-end gap-1">
          {c.plan.status === 'trialing' && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => run(c.id, 'extend-trial', 'Trial extended by 14 days')}
            >
              Extend trial
            </Button>
          )}
          {c.plan.status === 'read_only' ? (
            <Button size="sm" variant="ghost" onClick={() => run(c.id, 'reactivate', 'Clinic reactivated')}>
              Reactivate
            </Button>
          ) : (
            <Button size="sm" variant="ghost" className="text-danger" onClick={() => setSuspend(c)}>
              Suspend
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="min-h-dvh bg-background">
      <header className="flex items-center gap-3 border-b bg-surface px-4 py-3">
        <Logo />
        <Badge variant="outline">Platform admin</Badge>
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto"
          onClick={async () => {
            await staffLogout()
            nav('/auth/login')
          }}
        >
          <LogOut /> Sign out
        </Button>
      </header>
      <main className="mx-auto grid max-w-6xl gap-4 p-4">
        <p className="text-sm text-muted-foreground">
          Platform view: clinic accounts and service health only. Patient and clinical data is never shown
          here.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Clinics" value={list.length} icon={<Building2 />} />
          <StatCard
            label="Paying"
            value={list.filter((c) => c.plan.status === 'active').length}
            icon={<Activity />}
            tone="success"
          />
          <StatCard
            label="Video calls (30d)"
            value={list.reduce((s, c) => s + c.videoCalls30d, 0)}
            icon={<Video />}
          />
        </div>
        {clinics.error ? (
          <ErrorState message={friendlyMessage(clinics.error)} onRetry={() => clinics.refetch()} />
        ) : (
          <DataTable columns={columns} data={clinics.data} loading={clinics.isLoading} />
        )}
        <Card>
          <CardHeader>
            <CardTitle>Video call quality</CardTitle>
          </CardHeader>
          <CardContent>
            {!vq.data?.length ? (
              <p className="text-sm text-muted-foreground">No calls recorded yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground uppercase">
                  <tr>
                    <th className="py-2">Clinic</th>
                    <th className="text-right">Calls</th>
                    <th className="text-right">Success</th>
                    <th className="text-right">Avg RTT</th>
                    <th className="text-right">Reconnects</th>
                  </tr>
                </thead>
                <tbody>
                  {vq.data.map((r) => (
                    <tr key={r.clinicId} className="border-t tabular-nums">
                      <td className="py-2">{r.clinicName}</td>
                      <td className="text-right">{r.calls}</td>
                      <td className="text-right">{r.successRate}%</td>
                      <td className="text-right">{r.avgRttMs} ms</td>
                      <td className="text-right">{r.reconnects}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </main>
      <ConfirmDialog
        open={!!suspend}
        onOpenChange={(o) => !o && setSuspend(null)}
        title={`Suspend ${suspend?.name}?`}
        description="The clinic becomes read-only: staff can view records but cannot book or prescribe, and the booking page stops taking appointments."
        confirmLabel="Suspend"
        loading={act.isPending}
        onConfirm={() => suspend && run(suspend.id, 'suspend', 'Clinic suspended')}
      />
    </div>
  )
}
