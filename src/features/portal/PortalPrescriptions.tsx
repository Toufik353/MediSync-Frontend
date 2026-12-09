import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Eye, Pill } from 'lucide-react'
import { friendlyMessage } from '@/shared/api/client'
import type { RxDocument } from '@/shared/api/queries'
import { fmtDate } from '@/shared/lib/utils'
import { Button, Card, Skeleton } from '@/shared/ui/primitives'
import { Dialog, DialogContent } from '@/shared/ui/overlays'
import { EmptyState, ErrorState } from '@/shared/ui/domain'
import { RxPdfViewer } from '@/features/prescription/RxDocumentView'
import { portalQuery } from './api'

export function PortalPrescriptions({ patientId }: { patientId: string }) {
  const q = useQuery({
    queryKey: ['portal', 'rx', patientId],
    queryFn: () => portalQuery<RxDocument[]>('/patient/prescriptions', { patientId }),
  })
  const [open, setOpen] = useState<RxDocument | null>(null)
  if (q.isLoading) return <Skeleton className="h-40" />
  if (q.error) return <ErrorState message={friendlyMessage(q.error)} onRetry={() => q.refetch()} />
  if (!q.data?.length)
    return (
      <EmptyState
        title="No prescriptions yet"
        description="Prescriptions from your consultations will appear here."
      />
    )
  return (
    <div className="grid gap-2">
      {q.data.map((d) => (
        <Card key={d.prescription.id} className="flex items-center gap-3 p-4">
          <Pill className="size-5 text-primary" />
          <div className="flex-1">
            <div className="font-medium">
              {fmtDate(d.prescription.finalisedAt ?? d.prescription.createdAt)}
            </div>
            <div className="text-sm text-muted-foreground">
              {d.doctor.name} · {d.prescription.items.length} medicine
              {d.prescription.items.length === 1 ? '' : 's'}
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => setOpen(d)}>
            <Eye /> View
          </Button>
        </Card>
      ))}
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent title="Prescription" wide className="max-w-3xl">
          {open && <RxPdfViewer doc={open} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
