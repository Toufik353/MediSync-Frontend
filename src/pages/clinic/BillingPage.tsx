import { useState } from 'react'
import { toast } from 'sonner'
import { Check, FlaskConical } from 'lucide-react'
import type { PlanState } from '@/shared/api/types'
import { useBilling } from '@/shared/api/queries'
import { api, friendlyMessage, toastError } from '@/shared/api/client'
import { useCan } from '@/shared/hooks/useCan'
import { cn, fmtDate, formatMoney } from '@/shared/lib/utils'
import { useQueryClient } from '@tanstack/react-query'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Skeleton } from '@/shared/ui/primitives'
import { ErrorState, PageHeader } from '@/shared/ui/domain'
import { TestCheckout } from '@/features/booking/TestCheckout'
import { usePageTitle } from '@/features/auth/session'

type Paid = Exclude<PlanState['plan'], 'trial'>
const PLAN_COPY: Record<Paid, { name: string; features: string[] }> = {
  solo: {
    name: 'Solo',
    features: ['1 doctor', 'Online booking & reminders', 'Prescriptions & records', 'Video consultations'],
  },
  clinic: {
    name: 'Clinic',
    features: ['Up to 5 doctors', 'Everything in Solo', 'Reception queue & TV display', 'Reports'],
  },
  multi: {
    name: 'Multi-clinic',
    features: ['Up to 15 doctors', 'Everything in Clinic', 'Priority support', 'AI dictation'],
  },
}
const STATUS_LABEL: Record<PlanState['status'], string> = {
  trialing: 'Free trial',
  active: 'Active',
  payment_failed: 'Payment failed',
  read_only: 'Read-only',
}

/** FE-032: plans, upgrade via test checkout, invoices, and demo switches for the plan banners. */
export function BillingPage() {
  usePageTitle('Billing')
  const can = useCan()
  const qc = useQueryClient()
  const q = useBilling()
  const [buy, setBuy] = useState<Paid | null>(null)
  const [busy, setBusy] = useState(false)
  if (!can('billing.manage')) return <ErrorState message="Only clinic admins can manage billing." />
  if (q.error) return <ErrorState message={friendlyMessage(q.error)} onRetry={() => q.refetch()} />
  if (!q.data) return <Skeleton className="h-96" />
  const { plan, plans, invoices, doctors } = q.data
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['billing'] })
    void qc.invalidateQueries({ queryKey: ['clinic'] })
  }
  const simulate = async (status: PlanState['status']) => {
    await api('/billing/simulate', { method: 'POST', body: { status } }).catch(toastError)
    refresh()
  }

  return (
    <div className="grid gap-4">
      <PageHeader title="Billing" />
      <Card className="flex flex-wrap items-center gap-4 p-4">
        <div className="flex-1">
          <div className="text-sm text-muted-foreground">Current plan</div>
          <div className="text-lg font-semibold">
            {plan.plan === 'trial' ? 'Free trial' : PLAN_COPY[plan.plan].name}{' '}
            <Badge
              variant={plan.status === 'active' ? 'success' : plan.status === 'trialing' ? 'info' : 'danger'}
            >
              {STATUS_LABEL[plan.status]}
            </Badge>
          </div>
          <div className="text-sm text-muted-foreground">
            {plan.trialEndsAt && plan.status === 'trialing' && `Trial ends ${fmtDate(plan.trialEndsAt)} · `}
            {plan.renewsAt && plan.status === 'active' && `Renews ${fmtDate(plan.renewsAt)} · `}
            {doctors} of {plan.doctorLimit} doctors used
          </div>
        </div>
      </Card>

      <div className="grid gap-3 md:grid-cols-3">
        {(Object.keys(PLAN_COPY) as Paid[]).map((k) => {
          const current = plan.plan === k && plan.status === 'active'
          return (
            <Card key={k} className={cn('flex flex-col', current && 'ring-2 ring-primary')}>
              <CardHeader>
                <CardTitle>{PLAN_COPY[k].name}</CardTitle>
                <div className="text-2xl font-semibold">
                  {formatMoney(plans[k].price)}
                  <span className="text-sm font-normal text-muted-foreground"> / month + GST</span>
                </div>
              </CardHeader>
              <CardContent className="grid flex-1 content-between gap-4">
                <ul className="grid gap-1.5 text-sm">
                  {PLAN_COPY[k].features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className="size-4 text-success" /> {f}
                    </li>
                  ))}
                </ul>
                <Button
                  variant={current ? 'outline' : 'default'}
                  disabled={current || doctors > plans[k].doctorLimit}
                  onClick={() => setBuy(k)}
                >
                  {current
                    ? 'Current plan'
                    : doctors > plans[k].doctorLimit
                      ? `Too many doctors (${doctors})`
                      : `Choose ${PLAN_COPY[k].name}`}
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Invoices</CardTitle>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No invoices yet. They appear here after your first payment.
            </p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {invoices.map((i) => (
                  <tr key={i.id} className="border-t first:border-0">
                    <td className="py-2 font-mono text-xs">{i.id}</td>
                    <td>{fmtDate(i.date)}</td>
                    <td className="text-right tabular-nums">{formatMoney(i.amount)}</td>
                    <td className="text-right">
                      <Badge variant="success">{i.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <FlaskConical className="size-4" /> Demo: preview plan states
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => void simulate('trialing')}>
            Trial ending soon
          </Button>
          <Button size="sm" variant="outline" onClick={() => void simulate('payment_failed')}>
            Payment failed
          </Button>
          <Button size="sm" variant="outline" onClick={() => void simulate('read_only')}>
            Read-only
          </Button>
          <Button size="sm" variant="outline" onClick={() => void simulate('active')}>
            Back to active
          </Button>
        </CardContent>
      </Card>

      {buy && (
        <TestCheckout
          open
          amount={Math.round(plans[buy].price * 1.18)}
          description={`MediSync ${PLAN_COPY[buy].name} plan, monthly (incl. 18% GST)`}
          busy={busy}
          onClose={() => setBuy(null)}
          onResult={async (outcome) => {
            setBusy(true)
            try {
              await api('/billing/subscribe', { method: 'POST', body: { plan: buy, outcome } })
              toast.success(`You're on the ${PLAN_COPY[buy].name} plan`)
              setBuy(null)
            } catch (e) {
              toastError(e)
            } finally {
              setBusy(false)
              refresh()
            }
          }}
        />
      )}
    </div>
  )
}
