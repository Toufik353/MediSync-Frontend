import type { ConsultationPayload } from '@/shared/api/queries'
import { StatusPill } from '@/shared/ui/domain'

export function ConsultHeader({ data }: { data: ConsultationPayload }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <h1 className="text-lg font-semibold">Consultation</h1>
      <StatusPill status={data.appointment.status} />
      <span className="text-sm text-muted-foreground">
        {data.appointment.doctor.name} · {data.appointment.type === 'video' ? 'Video' : 'In clinic'}
        {data.appointment.token ? ` · Token ${data.appointment.token}` : ''}
      </span>
    </div>
  )
}
