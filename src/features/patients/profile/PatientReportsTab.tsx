import { useState } from 'react'
import { toast } from 'sonner'
import { Eye, FileText, Upload } from 'lucide-react'
import type { Attachment, ReportKind } from '@/shared/api/types'
import { useAddAttachment, useAttachments } from '@/shared/api/queries'
import { toastError } from '@/shared/api/client'
import { fmtDate } from '@/shared/lib/utils'
import { Button, Card, CardContent, CardHeader, CardTitle, NativeSelect, Skeleton } from '@/shared/ui/primitives'
import { EmptyState } from '@/shared/ui/domain'
import { FileDropzone, FileViewer, UploadProgressRow, uploadFile } from '@/shared/ui/files'

const KIND_LABEL: Record<ReportKind, string> = {
  blood_test: 'Blood test',
  x_ray: 'X-ray',
  scan: 'Scan',
  ecg: 'ECG',
  prescription: 'Old prescription',
  other: 'Other',
}

export function PatientReportsTab({ id }: { id: string }) {
  const q = useAttachments(id)
  const add = useAddAttachment(id)
  const [kind, setKind] = useState<ReportKind>('blood_test')
  const [uploads, setUploads] = useState<{ name: string; pct: number }[]>([])
  const [view, setView] = useState<Attachment | null>(null)
  const onFiles = async (files: File[]) => {
    for (const f of files) {
      setUploads((u) => [...u, { name: f.name, pct: 0 }])
      try {
        const up = await uploadFile(f, (pct) =>
          setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, pct } : x))),
        )
        await add.mutateAsync({ ...up, kind, visitId: null })
        toast.success(`${f.name} uploaded`)
      } catch (e) {
        toastError(e)
      } finally {
        setUploads((u) => u.filter((x) => x.name !== f.name))
      }
    }
  }
  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_320px]">
      <div className="grid content-start gap-2">
        {q.isLoading ? (
          <Skeleton className="h-32" />
        ) : !q.data?.length ? (
          <EmptyState title="No reports yet" />
        ) : (
          q.data.map((a) => (
            <Card key={a.id} className="flex items-center gap-3 p-3 text-sm">
              <FileText className="size-5 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{a.name}</div>
                <div className="text-xs text-muted-foreground">
                  {KIND_LABEL[a.kind]} · {fmtDate(a.createdAt)} ·{' '}
                  {a.uploadedBy === 'patient' ? 'Uploaded by patient' : 'Uploaded by clinic'}
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={() => setView(a)}>
                <Eye /> Open
              </Button>
            </Card>
          ))
        )}
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="size-4" /> Upload report
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <NativeSelect
            value={kind}
            onChange={(e) => setKind(e.target.value as ReportKind)}
            aria-label="Report type"
          >
            {Object.entries(KIND_LABEL).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </NativeSelect>
          <FileDropzone onFiles={(f) => void onFiles(f)} compact />
          {uploads.map((u) => (
            <UploadProgressRow key={u.name} name={u.name} pct={u.pct} />
          ))}
        </CardContent>
      </Card>
      {view && (
        <FileViewer
          fileId={view.fileId}
          name={view.name}
          mime={view.mime}
          open
          onOpenChange={(o) => !o && setView(null)}
        />
      )}
    </div>
  )
}
