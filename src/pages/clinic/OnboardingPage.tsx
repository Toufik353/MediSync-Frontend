import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { useClinic, useUpdateClinic } from '@/shared/api/queries'
import { cn } from '@/shared/lib/utils'
import { Card, CardContent } from '@/shared/ui/primitives'
import { PageSkeleton } from '@/shared/ui/domain'
import { usePageTitle } from '@/features/auth/session'
import { DetailsStep } from '@/features/onboarding/DetailsStep'
import { BrandStep } from '@/features/onboarding/BrandStep'
import { DoctorsStep } from '@/features/onboarding/DoctorsStep'
import { SchedulesStep } from '@/features/onboarding/SchedulesStep'
import { InviteStep } from '@/features/onboarding/InviteStep'
import { LinkStep } from '@/features/onboarding/LinkStep'

const STEPS = [
  'Clinic details',
  'Logo & letterhead',
  'Doctors',
  'Schedules',
  'Invite reception',
  'Booking link',
]

/** FE-006: clinic goes live in under 15 minutes. Progress is saved on the server so it can be resumed. */
export function OnboardingPage() {
  usePageTitle('Set up your clinic')
  const clinic = useClinic()
  const update = useUpdateClinic()
  const [step, setStep] = useState<number | null>(null)
  useEffect(() => {
    if (clinic.data && step === null) setStep(Math.min(clinic.data.onboardingStep, 5))
  }, [clinic.data, step])
  if (!clinic.data || step === null) return <PageSkeleton />

  const go = (n: number) => {
    setStep(n)
    if (n > clinic.data!.onboardingStep) update.mutate({ onboardingStep: n })
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <div>
        <h1 className="text-xl font-semibold">Set up {clinic.data.name}</h1>
        <p className="text-sm text-muted-foreground">
          Six short steps. You can leave and come back; your progress is saved.
        </p>
      </div>
      <ol className="grid grid-cols-3 gap-2 md:grid-cols-6" aria-label="Setup progress">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button
              type="button"
              disabled={i > clinic.data!.onboardingStep}
              onClick={() => setStep(i)}
              aria-current={i === step ? 'step' : undefined}
              className={cn(
                'flex w-full items-center gap-2 rounded-md border p-2 text-left text-xs disabled:cursor-not-allowed disabled:opacity-50',
                i === step && 'border-primary bg-primary-soft text-primary',
              )}
            >
              <span
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                  i < clinic.data!.onboardingStep ? 'bg-success text-white' : 'bg-muted',
                )}
              >
                {i < clinic.data!.onboardingStep ? <Check className="size-3" /> : i + 1}
              </span>
              {s}
            </button>
          </li>
        ))}
      </ol>
      <Card>
        <CardContent className="p-5">
          {step === 0 && <DetailsStep onNext={() => go(1)} />}
          {step === 1 && <BrandStep onNext={() => go(2)} onBack={() => setStep(0)} />}
          {step === 2 && <DoctorsStep onNext={() => go(3)} onBack={() => setStep(1)} />}
          {step === 3 && <SchedulesStep onNext={() => go(4)} onBack={() => setStep(2)} />}
          {step === 4 && <InviteStep onNext={() => go(5)} onBack={() => setStep(3)} />}
          {step === 5 && <LinkStep onBack={() => setStep(4)} />}
        </CardContent>
      </Card>
    </div>
  )
}
