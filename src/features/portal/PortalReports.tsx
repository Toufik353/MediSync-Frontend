import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Eye, FileText } from 'lucide-react'
import { api, toastError } from '@/shared/api/client'
import type { Attachment, ReportKind } from '@/shared/api/types'
import { fmtDate } from '@/shared/lib/utils'
import { Button, Card, Field, NativeSelect, Skeleton } from '@/shared/ui/primitives'
import { EmptyState } from '@/shared/ui/domain'
import { FileDropzone, FileViewer, UploadProgressRow, uploadFile } from '@/shared/ui/files'
import { portalQuery } from './api'

const KINDS: { value: ReportKind; label: string }[] = [
  { value: 'blood_test', label: 'Blood test' },
  { value: 'x_ray', label: 'X-ray' },
  { value: 'scan', label: 'Scan' },
  { value: 'ecg', label: 'ECG' },
  { value: 'prescription', label: 'Old prescription' },
  { value: 'other', label: 'Other' },
]

export function PortalReports({ patientId }: { patientId: string }) {
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['portal', 'reports', patientId],
    queryFn: () => portalQuery<Attachment[]>('/patient/attachments', { patientId }),
  })
  const [kind, setKind] = useState<ReportKind>('blood_test')
  const [uploads, setUploads] = useState<{ name: string; pct: number }[]>([])
  const [view, setView] = useState<Attachment | null>(null)

  const onFiles = async (files: File[]) => {
    for (const f of files) {
      setUploads((u) => [...u, { name: f.name, pct: 0 }])
      try {
        const up = await uploadFile(
          f,
          (pct) => setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, pct } : x))),
          'patient',
        )
        await api('/patient/attachments', {
          method: 'POST',
          auth: 'patient',
          body: { ...up, patientId, kind },
        })
        toast.success(`${f.name} uploaded. Your doctor can now see it.`)
      } catch (e) {
        toastError(e)
      } finally {
        setUploads((u) => u.filter((x) => x.name !== f.name))
      }
    }
    void qc.invalidateQueries({ queryKey: ['portal', 'reports', patientId] })
  }

  return (
    <div className="grid gap-3">
      <Card className="grid gap-3 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Type of report" className="w-48">
            <NativeSelect value={kind} onChange={(e) => setKind(e.target.value as ReportKind)}>
              {KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        <FileDropzone
          onFiles={(f) => void onFiles(f)}
          label="Upload a report (PDF or photo). On a phone you can use the camera."
        />
        {uploads.map((u) => (
          <UploadProgressRow key={u.name} name={u.name} pct={u.pct} />
        ))}
      </Card>
      {q.isLoading ? (
        <Skeleton className="h-24" />
      ) : !q.data?.length ? (
        <EmptyState title="No reports yet" />
      ) : (
        q.data.map((a) => (
          <Card key={a.id} className="flex items-center gap-3 p-3">
            <FileText className="size-5 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{a.name}</div>
              <div className="text-xs text-muted-foreground">
                {KINDS.find((k) => k.value === a.kind)?.label} · {fmtDate(a.createdAt)} ·{' '}
                {a.uploadedBy === 'patient' ? 'Uploaded by you' : 'From the clinic'}
              </div>
            </div>
            <Button size="sm" variant="outline" onClick={() => setView(a)}>
              <Eye /> Open
            </Button>
          </Card>
        ))
      )}
      {view && (
        <FileViewer
          fileId={view.fileId}
          name={view.name}
          mime={view.mime}
          open
          onOpenChange={(o) => !o && setView(null)}
          auth="patient"
        />
      )}
    </div>
  )
}
