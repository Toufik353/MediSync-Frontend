import { Link } from 'react-router'
import { CalendarPlus, CheckCircle2 } from 'lucide-react'
import type { AppointmentWithRefs } from '@/shared/api/types'
import { downloadText, fmtDateTime, formatMoney } from '@/shared/lib/utils'
import { Button, Card } from '@/shared/ui/primitives'
import { icsFor } from './api'

export function BookingConfirmation({
  a,
  clinic,
}: {
  a: AppointmentWithRefs
  clinic: { slug: string; name: string; address: string; city: string }
}) {
  const ics = icsFor(a, clinic.name, `${clinic.address}, ${clinic.city}`)
  return (
    <Card className="grid gap-4 p-5 text-center">
      <CheckCircle2 className="mx-auto size-12 text-success" />
      <div>
        <h2 className="text-xl font-semibold">Appointment confirmed</h2>
        <p className="text-sm text-muted-foreground">A confirmation was sent on WhatsApp.</p>
      </div>
      <div className="rounded-lg bg-muted p-3 text-left text-sm">
        <div className="font-medium">{a.doctor.name}</div>
        <div>{fmtDateTime(a.start)}</div>
        <div className="text-muted-foreground">
          {a.type === 'video'
            ? 'Video call. Join from your patient portal up to 15 minutes before.'
            : `${clinic.address}, ${clinic.city}`}
        </div>
        <div className="mt-1 text-muted-foreground">Paid {formatMoney(a.fee)}</div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => downloadText('appointment.ics', ics.text, 'text/calendar')}>
          <CalendarPlus /> Add to calendar
        </Button>
        <Button variant="outline" asChild>
          <a href={ics.google} target="_blank" rel="noreferrer">
            Google Calendar
          </a>
        </Button>
      </div>
      <Button asChild size="lg">
        <Link to="/me">Go to my appointments</Link>
      </Button>
      <Link to={`/c/${clinic.slug}/manage/${a.id}`} className="text-sm text-primary hover:underline">
        Reschedule or cancel
      </Link>
    </Card>
  )
}
