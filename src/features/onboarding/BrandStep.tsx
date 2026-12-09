import { useState } from 'react'
import { toastError } from '@/shared/api/client'
import { useClinic, useUpdateClinic } from '@/shared/api/queries'
import { Button, Field, Input } from '@/shared/ui/primitives'
import { FileDropzone, uploadFile } from '@/shared/ui/files'

export function BrandStep({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const clinic = useClinic().data!
  const update = useUpdateClinic()
  const [preview, setPreview] = useState<string | null>(
    clinic.logoFileId ? `/api/public/files/${clinic.logoFileId}` : null,
  )
  const [note, setNote] = useState(clinic.letterheadNote ?? '')
  const [busy, setBusy] = useState(false)
  return (
    <div className="grid gap-4">
      <h2 className="font-semibold">Logo and letterhead</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="grid gap-2">
          <FileDropzone
            multiple={false}
            accept={{ 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/svg+xml': ['.svg'] }}
            label={busy ? 'Uploading…' : 'Upload your logo'}
            onFiles={async ([f]) => {
              if (!f) return
              setBusy(true)
              try {
                const up = await uploadFile(f)
                await update.mutateAsync({ logoFileId: up.fileId })
                setPreview(URL.createObjectURL(f))
              } catch (err) {
                toastError(err)
              } finally {
                setBusy(false)
              }
            }}
          />
          <Field label="Letterhead line (timings, other info)" htmlFor="lh">
            <Input
              id="lh"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Mon–Sat 9 AM–1 PM, 5–9 PM"
            />
          </Field>
        </div>
        <div>
          <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Prescription header preview
          </div>
          <div className="rounded-md border bg-white p-4">
            <div className="flex items-center gap-3 border-b-2 border-primary pb-3">
              {preview ? (
                <img src={preview} alt="Clinic logo" className="size-12 object-contain" />
              ) : (
                <div className="flex size-12 items-center justify-center rounded bg-muted text-xs text-muted-foreground">
                  Logo
                </div>
              )}
              <div>
                <div className="font-semibold text-primary">{clinic.name}</div>
                <div className="text-xs text-muted-foreground">
                  {clinic.address}, {clinic.city} · {clinic.phone}
                </div>
                {note && <div className="text-xs text-muted-foreground">{note}</div>}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button
          loading={update.isPending}
          onClick={() => update.mutateAsync({ letterheadNote: note }).then(onNext).catch(toastError)}
        >
          Save and continue
        </Button>
      </div>
    </div>
  )
}
