import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ArrowLeft, CalendarPlus } from 'lucide-react'
import { usePatient } from '@/shared/api/queries'
import { friendlyMessage } from '@/shared/api/client'
import { useCan } from '@/shared/hooks/useCan'
import { fmtDate } from '@/shared/lib/utils'
import { Button, Card } from '@/shared/ui/primitives'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/overlays'
import { ErrorState, MaskedPhone, PageSkeleton, PatientBadge } from '@/shared/ui/domain'
import { RxPreviewDialog } from '@/features/prescription/RxDocumentView'
import { BookAppointmentDialog } from '@/features/appointments/BookAppointmentDialog'
import { PatientTimelineTab } from '@/features/patients/profile/PatientTimelineTab'
import { PatientVisitsTab } from '@/features/patients/profile/PatientVisitsTab'
import { PatientRxTab } from '@/features/patients/profile/PatientRxTab'
import { PatientReportsTab } from '@/features/patients/profile/PatientReportsTab'
import { PatientVitalsTab } from '@/features/patients/profile/PatientVitalsTab'
import { PatientAuditTab } from '@/features/patients/profile/PatientAuditTab'
import { usePageTitle } from '@/features/auth/session'

/** FE-016: patient header, timeline, visits, prescriptions, reports and vitals trend. */
export function PatientProfilePage() {
  usePageTitle('Patient record')
  const { id = '' } = useParams()
  const nav = useNavigate()
  const can = useCan()
  const p = usePatient(id)
  const full = can('patient.read')
  const canAudit = can('clinic.manage')
  const [rx, setRx] = useState<string | null>(null)
  const [book, setBook] = useState(false)
  if (p.isLoading) return <PageSkeleton />
  if (p.error || !p.data) return <ErrorState message={friendlyMessage(p.error)} onRetry={() => p.refetch()} />
  const pt = p.data
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start gap-3">
        <Button variant="ghost" size="icon-sm" aria-label="Back" onClick={() => nav(-1)}>
          <ArrowLeft />
        </Button>
        <div className="grid flex-1 gap-1">
          <PatientBadge
            name={pt.name}
            ageYears={pt.ageYears}
            gender={pt.gender}
            allergies={full ? pt.allergies : []}
            size="lg"
          />
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <MaskedPhone phone={pt.phone} reveal={can('patient.phone.full')} />
            {pt.bloodGroup && <span>Blood group {pt.bloodGroup}</span>}
            {full && pt.conditions.length > 0 && <span>Conditions: {pt.conditions.join(', ')}</span>}
            <span>Patient since {fmtDate(pt.createdAt)}</span>
          </div>
        </div>
        {can('appointment.manage') && (
          <Button onClick={() => setBook(true)}>
            <CalendarPlus /> Book appointment
          </Button>
        )}
      </div>

      {!full ? (
        <Card className="p-6 text-sm text-muted-foreground">
          Clinical records are visible to doctors only.
        </Card>
      ) : (
        <Tabs defaultValue="timeline">
          <TabsList>
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
            <TabsTrigger value="visits">Visits</TabsTrigger>
            <TabsTrigger value="rx">Prescriptions</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
            <TabsTrigger value="vitals">Vitals</TabsTrigger>
            {canAudit && <TabsTrigger value="audit">Audit log</TabsTrigger>}
          </TabsList>
          <TabsContent value="timeline">
            <PatientTimelineTab id={id} onRx={setRx} />
          </TabsContent>
          <TabsContent value="visits">
            <PatientVisitsTab id={id} />
          </TabsContent>
          <TabsContent value="rx">
            <PatientRxTab id={id} onOpen={setRx} />
          </TabsContent>
          <TabsContent value="reports">
            <PatientReportsTab id={id} />
          </TabsContent>
          <TabsContent value="vitals">
            <PatientVitalsTab id={id} />
          </TabsContent>
          {canAudit && (
            <TabsContent value="audit">
              <PatientAuditTab id={id} />
            </TabsContent>
          )}
        </Tabs>
      )}
      <RxPreviewDialog id={rx} open={!!rx} onOpenChange={(o) => !o && setRx(null)} onSelectVersion={setRx} />
      <BookAppointmentDialog
        open={book}
        onOpenChange={setBook}
        initial={book ? { patient: pt } : undefined}
      />
    </div>
  )
}
