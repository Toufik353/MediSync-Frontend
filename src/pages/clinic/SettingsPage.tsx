import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { toast } from 'sonner'
import { Copy, Download, ExternalLink } from 'lucide-react'
import type { Clinic, ClinicSettings } from '@/shared/api/types'
import { useClinic, useUpdateClinic } from '@/shared/api/queries'
import { friendlyMessage, toastError } from '@/shared/api/client'
import { useCan } from '@/shared/hooks/useCan'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Switch,
  Textarea,
} from '@/shared/ui/primitives'
import { ErrorState, PageHeader, PageSkeleton } from '@/shared/ui/domain'
import { FileDropzone, uploadFile } from '@/shared/ui/files'
import { usePageTitle } from '@/features/auth/session'
import { ActiveSessionsCard } from '@/features/auth/ActiveSessionsCard'

/** FE-030: clinic profile, booking link, reminders (with message preview), cancellation policy, feature flags. */
export function SettingsPage() {
  usePageTitle('Settings')
  const can = useCan()
  const q = useClinic()
  if (!can('clinic.manage')) return <ErrorState message="Only clinic admins can change settings." />
  if (q.isLoading) return <PageSkeleton />
  if (q.error || !q.data) return <ErrorState message={friendlyMessage(q.error)} onRetry={() => q.refetch()} />
  return <SettingsForm clinic={q.data} />
}

function SettingsForm({ clinic }: { clinic: Clinic }) {
  const upd = useUpdateClinic()
  const [profile, setProfile] = useState({
    name: clinic.name,
    phone: clinic.phone,
    email: clinic.email,
    address: clinic.address,
    city: clinic.city,
    about: clinic.about ?? '',
    letterheadNote: clinic.letterheadNote ?? '',
  })
  const [s, setS] = useState<ClinicSettings>(clinic.settings)
  const [qr, setQr] = useState('')
  const url = `${location.origin}/c/${clinic.slug}`
  useEffect(() => {
    void QRCode.toDataURL(url, { width: 200, margin: 1 }).then(setQr)
  }, [url])
  const saveProfile = () =>
    upd.mutate(profile, { onSuccess: () => toast.success('Clinic details saved'), onError: toastError })
  const saveSettings = (next: Partial<ClinicSettings>) => {
    const merged = { ...s, ...next }
    setS(merged)
    upd.mutate({ settings: merged }, { onSuccess: () => toast.success('Saved'), onError: toastError })
  }
  const policyChanged =
    s.cancellationWindowHours !== clinic.settings.cancellationWindowHours ||
    s.refundPercentInsideWindow !== clinic.settings.refundPercentInsideWindow ||
    s.refundPercentOutsideWindow !== clinic.settings.refundPercentOutsideWindow

  return (
    <div className="grid gap-4">
      <PageHeader title="Settings" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Clinic details</CardTitle>
            <CardDescription>Shown on the booking page and printed on prescriptions.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Field label="Clinic name">
              <Input
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Phone">
                <Input
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                />
              </Field>
              <Field label="Email">
                <Input
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Address">
              <Input
                value={profile.address}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
              />
            </Field>
            <Field label="City">
              <Input
                value={profile.city}
                onChange={(e) => setProfile({ ...profile, city: e.target.value })}
              />
            </Field>
            <Field label="About (booking page)">
              <Textarea
                rows={2}
                value={profile.about}
                onChange={(e) => setProfile({ ...profile, about: e.target.value })}
              />
            </Field>
            <Field label="Prescription footer note">
              <Input
                value={profile.letterheadNote}
                onChange={(e) => setProfile({ ...profile, letterheadNote: e.target.value })}
                placeholder="e.g. Clinic closed on Sundays"
              />
            </Field>
            <Field label="Logo">
              <FileDropzone
                compact
                multiple={false}
                accept={{ 'image/*': ['.png', '.jpg', '.jpeg', '.svg'] }}
                label={clinic.logoFileId ? 'Replace logo' : 'Upload logo (PNG or JPG)'}
                onFiles={async ([f]) => {
                  if (!f) return
                  try {
                    const up = await uploadFile(f)
                    upd.mutate({ logoFileId: up.fileId }, { onSuccess: () => toast.success('Logo updated') })
                  } catch (e) {
                    toastError(e)
                  }
                }}
              />
            </Field>
            <Button className="w-fit" onClick={saveProfile} loading={upd.isPending}>
              Save details
            </Button>
          </CardContent>
        </Card>

        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Booking link</CardTitle>
              <CardDescription>
                Share on WhatsApp, Google Maps or print the QR code for the reception desk.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-4">
              {qr && <img src={qr} alt="QR code for the booking page" className="size-32 rounded border" />}
              <div className="grid gap-2">
                <code className="rounded bg-muted px-2 py-1 text-xs">{url}</code>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void navigator.clipboard.writeText(url).then(() => toast.success('Link copied'))
                    }
                  >
                    <Copy /> Copy
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <a href={qr} download={`${clinic.slug}-booking-qr.png`}>
                      <Download /> QR
                    </a>
                  </Button>
                  <Button size="sm" variant="ghost" asChild>
                    <a href={url} target="_blank" rel="noreferrer">
                      <ExternalLink /> Open
                    </a>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Reminders</CardTitle>
              <CardDescription>Sent on WhatsApp, with SMS as a fallback.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <Toggle
                label="24 hours before"
                checked={s.reminder24h}
                onChange={(v) => saveSettings({ reminder24h: v })}
              />
              <Toggle
                label="1 hour before"
                checked={s.reminder1h}
                onChange={(v) => saveSettings({ reminder1h: v })}
              />
              <Toggle
                label="Follow-up due reminder"
                checked={s.followUpReminder}
                onChange={(v) => saveSettings({ followUpReminder: v })}
              />
              <div className="rounded-lg bg-[#e7f8ee] p-3 text-sm text-slate-800">
                <div className="mb-1 text-xs font-medium text-slate-600">Message preview</div>
                Reminder: your appointment with Dr. Anjali Rao at {profile.name} is tomorrow at 10:30 AM.
                Token and directions: {url.replace(/^https?:\/\//, '')}. Reply C to cancel.
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Cancellation and refunds</CardTitle>
              <CardDescription>
                Applied automatically when patients cancel online. Shown to them before they confirm.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <div className="grid grid-cols-3 gap-3">
                <Field label="Window (hours)">
                  <Input
                    type="number"
                    min={0}
                    max={72}
                    value={s.cancellationWindowHours}
                    onChange={(e) => setS({ ...s, cancellationWindowHours: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Refund before (%)">
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={s.refundPercentOutsideWindow}
                    onChange={(e) => setS({ ...s, refundPercentOutsideWindow: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Refund within (%)">
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={s.refundPercentInsideWindow}
                    onChange={(e) => setS({ ...s, refundPercentInsideWindow: Number(e.target.value) })}
                  />
                </Field>
              </div>
              <p className="text-sm text-muted-foreground">
                Cancel more than {s.cancellationWindowHours} h before: {s.refundPercentOutsideWindow}% refund.
                Within {s.cancellationWindowHours} h: {s.refundPercentInsideWindow}% refund.
              </p>
              <Button
                className="w-fit"
                disabled={!policyChanged}
                onClick={() => saveSettings({})}
                loading={upd.isPending}
              >
                Save policy
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Features</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <Toggle
                label="AI dictation in consultation (beta)"
                checked={s.flags.aiDictation}
                onChange={(v) => saveSettings({ flags: { ...s.flags, aiDictation: v } })}
              />
              <Toggle
                label="Waiting-room TV display"
                checked={s.flags.tvMode}
                onChange={(v) => saveSettings({ flags: { ...s.flags, tvMode: v } })}
              />
            </CardContent>
          </Card>
        </div>
      </div>
      <ActiveSessionsCard />
    </div>
  )
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </label>
  )
}
