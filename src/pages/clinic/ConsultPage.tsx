import { useNavigate, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { useConsultation } from '@/shared/api/queries'
import { friendlyMessage } from '@/shared/api/client'
import { useCan } from '@/shared/hooks/useCan'
import { Button } from '@/shared/ui/primitives'
import { ErrorState, PageSkeleton } from '@/shared/ui/domain'
import { ConsultationWorkspace } from '@/features/consultation/ConsultationWorkspace'
import { ConsultHeader } from '@/features/consultation/ConsultHeader'
import { usePageTitle } from '@/features/auth/session'

export function ConsultPage() {
  usePageTitle('Consultation')
  const { appointmentId = '' } = useParams()
  const can = useCan()
  const nav = useNavigate()
  const q = useConsultation(appointmentId)
  if (!can('visit.write')) return <ErrorState message="Only doctors can open the consultation screen." />
  if (q.isLoading) return <PageSkeleton />
  if (q.error || !q.data) return <ErrorState message={friendlyMessage(q.error)} onRetry={() => q.refetch()} />
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon-sm" aria-label="Back" onClick={() => nav(-1)}>
          <ArrowLeft />
        </Button>
        <ConsultHeader data={q.data} />
      </div>
      <ConsultationWorkspace data={q.data} onFinished={() => nav('/clinic')} />
    </div>
  )
}
