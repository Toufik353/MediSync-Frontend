import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Download, Printer, RotateCcw } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { usePayments, useRefund, useClinic, type PaymentRow } from '@/shared/api/queries'
import { api, friendlyMessage, toastError } from '@/shared/api/client'
import { useCan } from '@/shared/hooks/useCan'
import { addDays, clinicDay, downloadText, fmtDateTime, formatMoney, toCsv } from '@/shared/lib/utils'
import { Badge, Button, Field, Input } from '@/shared/ui/primitives'
import { ConfirmDialog, Dialog, DialogContent } from '@/shared/ui/overlays'
import { ErrorState, PageHeader, StatCard } from '@/shared/ui/domain'
import { DataTable, type PermColumn } from '@/shared/ui/DataTable'
import { usePageTitle } from '@/features/auth/session'
import { DatePicker } from '@/shared/ui/DateTimePicker'

/** FE-029: payments with refunds (confirm first) and printable receipts. */
export function PaymentsPage() {
  usePageTitle('Payments')
  const can = useCan()
  const [from, setFrom] = useState(addDays(clinicDay(), -30))
  const [to, setTo] = useState(clinicDay())
  const q = usePayments(from, to)
  const [refundFor, setRefundFor] = useState<PaymentRow | null>(null)
  const [receipt, setReceipt] = useState<PaymentRow | null>(null)

  const rows = q.data ?? []
  const collected = rows.filter((p) => p.status === 'captured').reduce((s, p) => s + p.amount, 0)
  const refunded = rows.reduce((s, p) => s + p.refundedAmount, 0)

  const columns = useMemo<PermColumn<PaymentRow>[]>(
    () => [
      { header: 'Date', cell: ({ row }) => fmtDateTime(row.original.createdAt) },
      { header: 'Patient', cell: ({ row }) => row.original.patientName },
      { header: 'Method', cell: ({ row }) => row.original.method.toUpperCase() },
      {
        header: 'Amount',
        cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.amount)}</span>,
      },
      {
        header: 'Status',
        cell: ({ row: { original: p } }) =>
          p.refundStatus !== 'none' ? (
            <Badge variant="outline">
              {p.refundStatus === 'full' ? 'Refunded' : `Refunded ${formatMoney(p.refundedAmount)}`}
            </Badge>
          ) : (
            <Badge variant={p.status === 'captured' ? 'success' : 'outline'}>
              {p.status === 'captured' ? 'Paid' : p.status}
            </Badge>
          ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row: { original: p } }) => (
          <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            <Button size="sm" variant="ghost" onClick={() => setReceipt(p)}>
              <Printer /> Receipt
            </Button>
            {can('payment.refund') && p.status === 'captured' && p.refundStatus !== 'full' && (
              <Button size="sm" variant="ghost" onClick={() => setRefundFor(p)}>
                <RotateCcw /> Refund
              </Button>
            )}
          </div>
        ),
      },
    ],
    [can],
  )

  return (
    <div className="grid gap-4">
      <PageHeader
        title="Payments"
        actions={
          <div className="flex flex-wrap items-end gap-2">
            <Field label="From">
              <DatePicker value={from} max={to} aria-label="From" onChange={setFrom} />
            </Field>
            <Field label="To">
              <DatePicker value={to} min={from} max={clinicDay()} aria-label="To" onChange={setTo} />
            </Field>
            <Button
              variant="outline"
              onClick={() =>
                downloadText(
                  `payments-${from}-to-${to}.csv`,
                  toCsv(
                    rows.map((p) => ({
                      receiptNo: p.receiptNo ?? '',
                      date: p.createdAt,
                      patient: p.patientName,
                      method: p.method,
                      amount: p.amount / 100,
                      refunded: p.refundedAmount / 100,
                      status: p.status,
                      reference: p.gatewayRef ?? '',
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
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Collected" value={formatMoney(collected)} />
        <StatCard label="Refunded" value={formatMoney(refunded)} tone="warning" />
        <StatCard label="Net" value={formatMoney(collected - refunded)} tone="success" />
      </div>
      {q.error ? (
        <ErrorState message={friendlyMessage(q.error)} onRetry={() => q.refetch()} />
      ) : (
        <DataTable
          columns={columns}
          data={q.data}
          loading={q.isLoading}
          empty="No payments in this period."
        />
      )}
      <RefundDialog payment={refundFor} onClose={() => setRefundFor(null)} />
      <ReceiptDialog payment={receipt} onClose={() => setReceipt(null)} />
    </div>
  )
}

function RefundDialog({ payment, onClose }: { payment: PaymentRow | null; onClose: () => void }) {
  const refund = useRefund()
  const max = payment ? payment.amount - payment.refundedAmount : 0
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [confirm, setConfirm] = useState(false)
  const paise = Math.round(Number(amount || max / 100) * 100)
  const valid = paise > 0 && paise <= max
  return (
    <>
      <Dialog
        open={!!payment && !confirm}
        onOpenChange={(o) => !o && (onClose(), setAmount(''), setReason(''))}
      >
        <DialogContent
          title="Refund payment"
          description={payment ? `${payment.patientName} · paid ${formatMoney(payment.amount)}` : ''}
        >
          <div className="grid gap-3">
            <Field
              label={`Amount (up to ${formatMoney(max)})`}
              error={amount && !valid ? 'Enter an amount within the refundable balance' : undefined}
            >
              <Input
                inputMode="decimal"
                placeholder={String(max / 100)}
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
              />
            </Field>
            <Field label="Reason (shared with the patient)">
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Doctor unavailable"
              />
            </Field>
            <Button disabled={!valid} onClick={() => setConfirm(true)}>
              Continue
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Refund ${formatMoney(paise)}?`}
        description="The money goes back to the patient's original payment method in 5–7 working days. This cannot be undone."
        confirmLabel="Issue refund"
        loading={refund.isPending}
        onConfirm={() =>
          payment &&
          refund.mutate(
            { id: payment.id, amount: paise, reason: reason || undefined },
            {
              onSuccess: () => {
                toast.success('Refund issued. The patient has been notified.')
                setConfirm(false)
                setAmount('')
                setReason('')
                onClose()
              },
              onError: toastError,
            },
          )
        }
      />
    </>
  )
}

function ReceiptDialog({ payment: p, onClose }: { payment: PaymentRow | null; onClose: () => void }) {
  const clinic = useClinic()
  const receiptQuery = useQuery({
    queryKey: ['payment', 'receipt', p?.id],
    queryFn: () =>
      api<{ paymentId: string; receiptNo: string; gstExempt: boolean; html: string }>(
        `/payments/${p!.id}/receipt`,
      ),
    enabled: !!p,
  })
  const receiptNo = receiptQuery.data?.receiptNo ?? p?.receiptNo ?? p?.id.toUpperCase() ?? ''
  return (
    <Dialog open={!!p} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Receipt">
        {p && (
          <div className="grid gap-3">
            <div className="print-area grid gap-2 rounded-lg border bg-white p-5 text-sm text-slate-900">
              <div className="text-center">
                <div className="text-base font-semibold">{clinic.data?.name}</div>
                <div className="text-xs text-slate-500">
                  {clinic.data?.address}, {clinic.data?.city} · {clinic.data?.phone}
                </div>
              </div>
              <hr />
              <Row k="Receipt no." v={<span className="font-mono">{receiptNo}</span>} />
              <Row k="Date" v={fmtDateTime(p.createdAt)} />
              <Row k="Received from" v={p.patientName} />
              <Row k="For" v="Consultation fee (GST-exempt)" />
              <Row k="Method" v={p.method.toUpperCase()} />
              {p.gatewayRef && <Row k="Reference" v={p.gatewayRef} />}
              <hr />
              <Row k="Amount" v={<b>{formatMoney(p.amount)}</b>} />
              {p.refundedAmount > 0 && <Row k="Refunded" v={`− ${formatMoney(p.refundedAmount)}`} />}
              <p className="pt-1 text-xs text-slate-500">
                Healthcare services are exempt from GST under Notification No. 12/2017-Central Tax (Rate).
              </p>
            </div>
            <Button className="no-print" onClick={() => window.print()}>
              <Printer /> Print
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex justify-between gap-4">
    <span className="text-slate-500">{k}</span>
    <span className="text-right">{v}</span>
  </div>
)
