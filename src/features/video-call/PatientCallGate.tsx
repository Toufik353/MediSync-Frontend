import type { ReactNode } from 'react'
import { usePatientSession } from '@/shared/stores/session'
import { PageSkeleton } from '@/shared/ui/domain'
import { LAST_CLINIC_KEY, PatientOtpLogin } from '@/features/portal/PatientOtpLogin'
import { usePatientBootstrap } from '@/features/auth/session'

/** Patient pages that need a session: restore it from the refresh cookie, else ask for OTP. */
export function PatientGate({
  children,
  title,
  subtitle,
}: {
  children: ReactNode
  title?: string
  subtitle?: string
}) {
  const boot = usePatientBootstrap()
  const token = usePatientSession((s) => s.accessToken)
  if (boot === 'loading') return <PageSkeleton />
  if (!token)
    return (
      <div className="patient-ui min-h-dvh bg-background p-3 pt-8">
        <PatientOtpLogin
          slug={localStorage.getItem(LAST_CLINIC_KEY) ?? 'sunrise'}
          title={title}
          subtitle={subtitle}
        />
      </div>
    )
  return <>{children}</>
}
