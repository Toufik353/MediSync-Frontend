import { lazy, Suspense, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { CalendarPlus, LogOut, UserPlus } from 'lucide-react'
import type { Patient } from '@/shared/api/types'
import { cn } from '@/shared/lib/utils'
import { usePatientSession } from '@/shared/stores/session'
import { Button, Skeleton } from '@/shared/ui/primitives'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/overlays'
import { EmptyState, Logo } from '@/shared/ui/domain'
import { chatApi } from '@/features/chat/api'
import { LAST_CLINIC_KEY } from '@/features/portal/PatientOtpLogin'
import { portalQuery } from '@/features/portal/api'
import { PortalAppointments } from '@/features/portal/PortalAppointments'
import { PortalPrescriptions } from '@/features/portal/PortalPrescriptions'
import { PortalVisits } from '@/features/portal/PortalVisits'
import { PortalReports } from '@/features/portal/PortalReports'
import { PortalPrivacy } from '@/features/portal/PortalPrivacy'
import { AddFamilyDialog } from '@/features/portal/AddFamilyDialog'
import { PatientGate } from '@/features/video-call/PatientCallGate'
import { patientLogout, usePageTitle } from '@/features/auth/session'

const ChatWidget = lazy(() =>
  import('@/features/chat/ChatWidget').then((m) => ({ default: m.ChatWidget })),
)

type Me = { patients: Patient[]; clinic: { name: string; slug: string; phone: string } }

/** FE-027/028: the patient's own account — appointments, visits, prescriptions, reports, family and privacy. */
export function PortalPage() {
  usePageTitle('My health')
  return (
    <PatientGate title="Sign in to your account" subtitle="See your appointments, prescriptions and reports.">
      <Portal />
    </PatientGate>
  )
}

function Portal() {
  const nav = useNavigate()
  const { patients, activePatientId, setActivePatient } = usePatientSession()
  const me = useQuery({ queryKey: ['portal', 'me'], queryFn: () => portalQuery<Me>('/patient/me') })
  const clinicSlug = me.data?.clinic.slug
  const chatConfig = useQuery({
    queryKey: ['publicChatConfig', clinicSlug],
    queryFn: () => chatApi.config(clinicSlug!),
    enabled: !!clinicSlug,
    retry: false,
  })
  const list = me.data?.patients ?? patients
  const active = list.find((p) => p.id === activePatientId) ?? list[0]
  const [addOpen, setAddOpen] = useState(false)
  if (me.data?.clinic.slug) localStorage.setItem(LAST_CLINIC_KEY, me.data.clinic.slug)

  return (
    <div className="patient-ui min-h-dvh bg-background">
      <header className="sticky top-0 z-10 border-b bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Logo />
          <span className="hidden truncate text-sm text-muted-foreground sm:block">
            {me.data?.clinic.name}
          </span>
          <div className="ml-auto flex items-center gap-2">
            {me.data && (
              <Button size="sm" variant="outline" asChild>
                <Link to={`/c/${me.data.clinic.slug}`}>
                  <CalendarPlus /> Book
                </Link>
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                await patientLogout()
                nav('/me')
              }}
            >
              <LogOut /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-4 p-4">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Family members">
          {list.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActivePatient(p.id)}
              aria-pressed={p.id === active?.id}
              className={cn(
                'rounded-full border px-3 py-1.5 text-sm',
                p.id === active?.id
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-surface hover:bg-muted',
              )}
            >
              {p.name.split(' ')[0]}
              {p.ageYears != null && <span className="opacity-90"> · {p.ageYears}y</span>}
            </button>
          ))}
          <Button size="sm" variant="ghost" onClick={() => setAddOpen(true)}>
            <UserPlus /> Add family member
          </Button>
        </div>

        {!active ? (
          me.isLoading ? (
            <Skeleton className="h-40" />
          ) : (
            <EmptyState
              title="No patient profile yet"
              description="Book your first appointment to create one."
            />
          )
        ) : (
          <Tabs defaultValue="appointments">
            <TabsList className="w-full overflow-x-auto">
              <TabsTrigger value="appointments">Appointments</TabsTrigger>
              <TabsTrigger value="prescriptions">Prescriptions</TabsTrigger>
              <TabsTrigger value="visits">Visits</TabsTrigger>
              <TabsTrigger value="reports">Reports</TabsTrigger>
              <TabsTrigger value="privacy">Privacy</TabsTrigger>
            </TabsList>
            <TabsContent value="appointments">
              <PortalAppointments patientId={active.id} slug={me.data?.clinic.slug ?? 'sunrise'} />
            </TabsContent>
            <TabsContent value="prescriptions">
              <PortalPrescriptions patientId={active.id} />
            </TabsContent>
            <TabsContent value="visits">
              <PortalVisits patientId={active.id} />
            </TabsContent>
            <TabsContent value="reports">
              <PortalReports patientId={active.id} />
            </TabsContent>
            <TabsContent value="privacy">
              <PortalPrivacy patient={active} />
            </TabsContent>
          </Tabs>
        )}
      </main>
      <AddFamilyDialog open={addOpen} onOpenChange={setAddOpen} onAdded={(p) => setActivePatient(p.id)} />
      {clinicSlug && chatConfig.data?.enabled && (
        <Suspense fallback={null}>
          <ChatWidget
            clinicSlug={clinicSlug}
            clinicName={me.data?.clinic.name}
            mode="patient"
          />
        </Suspense>
      )}
    </div>
  )
}
