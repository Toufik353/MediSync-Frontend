import { useState } from 'react'
import { CreditCard, Landmark, ShieldCheck, Smartphone, FlaskConical } from 'lucide-react'
import { cn, formatMoney } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'

export type PayMethod = 'upi' | 'card' | 'netbanking'

/**
 * Payment step. Production opens Razorpay Checkout.js (test mode) with the order id from the backend and
 * the backend verifies the signature. With no backend, this test dialog stands in for it and lets you try
 * both the success and the failure path.
 */
export function TestCheckout({
  open,
  amount,
  description,
  onResult,
  onClose,
  busy,
}: {
  open: boolean
  amount: number
  description: string
  onResult: (outcome: 'success' | 'failure', method: PayMethod) => void
  onClose: () => void
  busy?: boolean
}) {
  const [method, setMethod] = useState<PayMethod>('upi')
  const methods: { id: PayMethod; label: string; icon: React.ReactNode; hint: string }[] = [
    { id: 'upi', label: 'UPI', icon: <Smartphone />, hint: 'Any UPI app' },
    { id: 'card', label: 'Card', icon: <CreditCard />, hint: 'Test card 4111 1111 1111 1111' },
    { id: 'netbanking', label: 'Netbanking', icon: <Landmark />, hint: 'All major banks' },
  ]
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent title="Complete payment" description={description} className="max-w-sm">
        <div className="flex items-center gap-2 rounded-md bg-warning-soft p-2 text-xs text-warning">
          <FlaskConical className="size-4 shrink-0" /> Test mode. No real money moves. This stands in for the
          payment gateway.
        </div>
        <div className="text-center">
          <div className="text-sm text-muted-foreground">Amount</div>
          <div className="text-3xl font-semibold tabular-nums">{formatMoney(amount)}</div>
        </div>
        <div className="grid gap-2" role="radiogroup" aria-label="Payment method">
          {methods.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={method === m.id}
              onClick={() => setMethod(m.id)}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-md border p-3 text-left [&_svg]:size-5',
                method === m.id && 'border-primary bg-primary-soft',
              )}
            >
              {m.icon}
              <span>
                <span className="block text-sm font-medium">{m.label}</span>
                <span className="block text-xs text-muted-foreground">{m.hint}</span>
              </span>
            </button>
          ))}
        </div>
        <Button size="lg" loading={busy} onClick={() => onResult('success', method)}>
          Pay {formatMoney(amount)}
        </Button>
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => onResult('failure', method)}>
          Simulate a failed payment
        </Button>
        <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5" /> Payments are verified by the clinic’s server.
        </p>
      </DialogContent>
    </Dialog>
  )
}
