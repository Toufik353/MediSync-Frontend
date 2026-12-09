import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { friendlyMessage, toastError } from '@/shared/api/client'
import { fmtDateTime } from '@/shared/lib/utils'
import { Card, Checkbox, Label } from '@/shared/ui/primitives'
import { ErrorState, Logo, PageSkeleton } from '@/shared/ui/domain'
import { usePageTitle } from '@/features/auth/session'
import { PreCallCheck } from '@/features/video-call/PreCallCheck'
import { PatientGate } from '@/features/video-call/PatientCallGate'
import { callApi, useCallInfo } from '@/features/video-call/api'

/** FE-021: device and network check plus telemedicine consent, before the waiting room. */
export function PreCallPage() {
  usePageTitle('Check your camera')
  return (
    <PatientGate title="Join your video consultation" subtitle="Confirm your mobile number to continue.">
      <PreCall />
    </PatientGate>
  )
}

function PreCall() {
  const { appointmentId: id = '' } = useParams()
  const nav = useNavigate()
  const info = useCallInfo(id, 'patient')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  if (info.isLoading) return <PageSkeleton />
  if (info.error || !info.data)
    return (
      <div className="p-6">
        <ErrorState message={friendlyMessage(info.error)} />
      </div>
    )
  const a = info.data.appointment
  const needConsent = !info.data.consentGiven

  const go = async () => {
    if (needConsent) {
      if (!consent) return toast.info('Please tick the consent box below first.')
      setBusy(true)
      try {
        await callApi.consent(id)
      } catch (e) {
        toastError(e)
        setBusy(false)
        return
      }
    }
    nav(`/call/${id}`)
  }

  return (
    <div className="patient-ui min-h-dvh bg-background">
      <div className="mx-auto grid max-w-4xl gap-4 p-4">
        <div className="flex items-center justify-between">
          <Logo />
          <span className="text-sm text-muted-foreground">{info.data.clinicName}</span>
        </div>
        <div>
          <h1 className="text-xl font-semibold">Let's check your camera and microphone</h1>
          <p className="text-sm text-muted-foreground">
            Video consultation with {a.doctor.name} · {fmtDateTime(a.start)}
          </p>
        </div>
        <Card className="p-4">
          <PreCallCheck onReady={go} readyLabel={busy ? 'Saving…' : 'Continue to waiting room'} />
        </Card>
        {needConsent && (
          <Card className="flex items-start gap-3 p-4">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
            <div className="grid gap-2 text-sm">
              <b>Consent for teleconsultation</b>
              <p className="text-muted-foreground">
                A video consultation has limits: the doctor cannot examine you physically and may ask you to
                visit the clinic. The call is not recorded. Notes and any prescription are saved to your
                record, as in a clinic visit (Telemedicine Practice Guidelines, 2020).
              </p>
              <Label className="flex items-center gap-2 font-medium">
                <Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} /> I understand and
                agree to a video consultation
              </Label>
              {!consent && <p className="text-xs text-muted-foreground">Tick the box to continue.</p>}
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}
