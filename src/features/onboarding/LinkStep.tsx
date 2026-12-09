import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import QRCode from 'qrcode'
import { toast } from 'sonner'
import { Copy, Download, ExternalLink, PartyPopper } from 'lucide-react'
import { toastError } from '@/shared/api/client'
import { useClinic, useUpdateClinic } from '@/shared/api/queries'
import { Button, Input } from '@/shared/ui/primitives'

export function LinkStep({ onBack }: { onBack: () => void }) {
  const clinic = useClinic().data!
  const update = useUpdateClinic()
  const nav = useNavigate()
  const url = `${location.origin}/c/${clinic.slug}`
  const [qr, setQr] = useState<string | null>(null)
  useEffect(() => {
    QRCode.toDataURL(url, { width: 220, margin: 1 }).then(setQr)
  }, [url])
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-2">
        <PartyPopper className="text-primary" />
        <h2 className="font-semibold">You’re ready to take bookings</h2>
      </div>
      <div className="grid items-center gap-4 md:grid-cols-[1fr_auto]">
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">
            Share this link on WhatsApp, Google Business Profile and Instagram. Print the QR for your
            reception desk.
          </p>
          <div className="flex gap-2">
            <Input readOnly value={url} aria-label="Booking link" />
            <Button
              variant="outline"
              onClick={() => navigator.clipboard.writeText(url).then(() => toast.success('Link copied'))}
            >
              <Copy /> Copy
            </Button>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <a href={url} target="_blank" rel="noreferrer">
                <ExternalLink /> Open booking page
              </a>
            </Button>
            {qr && (
              <Button variant="outline" asChild>
                <a href={qr} download={`${clinic.slug}-booking-qr.png`}>
                  <Download /> Download QR
                </a>
              </Button>
            )}
          </div>
        </div>
        {qr && (
          <img src={qr} alt="QR code for the booking page" className="size-44 rounded border bg-white p-2" />
        )}
      </div>
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button
          loading={update.isPending}
          onClick={() =>
            update.mutate(
              { onboardingStep: 6, onboardingDone: true },
              {
                onSuccess: () => {
                  toast.success('Clinic is live')
                  nav('/clinic')
                },
                onError: toastError,
              },
            )
          }
        >
          Finish setup
        </Button>
      </div>
    </div>
  )
}
