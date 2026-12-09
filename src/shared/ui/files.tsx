import * as React from 'react'
import { useDropzone } from 'react-dropzone'
import { Camera, FileText, UploadCloud } from 'lucide-react'
import { api } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { Button, Progress } from './primitives'
import { Dialog, DialogContent } from './overlays'

const ACCEPT = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/heic': ['.heic'],
  'image/webp': ['.webp'],
}
const MAX = 20 * 1024 * 1024

export interface UploadedFile {
  fileId: string
  name: string
  mime: string
  size: number
}

/** presign → PUT with XHR (for progress) → caller confirms by linking the file id to a record. */
export async function uploadFile(
  file: File,
  onProgress?: (pct: number) => void,
  auth: 'staff' | 'patient' = 'staff',
): Promise<UploadedFile> {
  const { fileId, uploadUrl } = await api<{ fileId: string; uploadUrl: string }>('/files/presign', {
    method: 'POST',
    body: { name: file.name, mime: file.type, size: file.size },
    auth,
  })
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', uploadUrl)
    xhr.setRequestHeader('Content-Type', file.type)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100))
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error('Upload failed')))
    xhr.onerror = () => reject(new Error('Upload failed'))
    xhr.send(file)
  })
  onProgress?.(100)
  return { fileId, name: file.name, mime: file.type, size: file.size }
}

export function FileDropzone({
  onFiles,
  accept = ACCEPT,
  multiple = true,
  label = 'Drop reports here, or click to choose',
  compact,
  capture,
}: {
  onFiles: (files: File[]) => void
  accept?: Record<string, string[]>
  multiple?: boolean
  label?: string
  compact?: boolean
  capture?: boolean
}) {
  const [error, setError] = React.useState<string | null>(null)
  const cameraRef = React.useRef<HTMLInputElement>(null)
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept,
    multiple,
    maxSize: MAX,
    onDrop: (ok, rejected) => {
      setError(
        rejected.length ? 'Some files were skipped: only PDF or images under 20 MB are allowed.' : null,
      )
      if (ok.length) onFiles(ok)
    },
  })
  return (
    <div className="grid gap-2">
      <div
        {...getRootProps()}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed text-center text-sm text-muted-foreground transition-colors hover:border-primary/60',
          compact ? 'p-3' : 'p-6',
          isDragActive && 'border-primary bg-primary-soft',
        )}
      >
        <input {...getInputProps()} />
        <UploadCloud className="size-5" />
        <span>{label}</span>
        <span className="text-xs">PDF, JPG, PNG, HEIC · up to 20 MB</span>
      </div>
      {capture && (
        <>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => e.target.files?.length && onFiles(Array.from(e.target.files))}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => cameraRef.current?.click()}
            className="md:hidden"
          >
            <Camera /> Take a photo
          </Button>
        </>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  )
}

export function UploadProgressRow({ name, pct }: { name: string; pct: number }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <FileText className="size-4 shrink-0 text-muted-foreground" />
      <span className="w-40 truncate">{name}</span>
      <Progress value={pct} className="flex-1" />
      <span className="w-10 text-right text-xs tabular-nums">{pct}%</span>
    </div>
  )
}

/** Fetches a fresh short-lived signed URL just in time; URLs are never cached or stored. */
export function FileViewer({
  fileId,
  name,
  mime,
  open,
  onOpenChange,
  auth = 'staff',
}: {
  fileId: string
  name: string
  mime: string
  open: boolean
  onOpenChange: (o: boolean) => void
  auth?: 'staff' | 'patient'
}) {
  const [src, setSrc] = React.useState<string | null>(null)
  React.useEffect(() => {
    if (!open) return
    let revoke: string | null = null
    setSrc(null)
    api<{ url: string }>(`/files/${fileId}/url`, { auth })
      .then((r) => fetch(r.url))
      .then((r) => r.blob())
      .then((b) => {
        revoke = URL.createObjectURL(b)
        setSrc(revoke)
      })
      .catch(() => setSrc(''))
    return () => {
      if (revoke) URL.revokeObjectURL(revoke)
    }
  }, [open, fileId, auth])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={name} wide>
        <div className="flex min-h-[60vh] items-center justify-center rounded-md bg-muted">
          {src === null ? (
            <span className="text-sm text-muted-foreground">Loading…</span>
          ) : src === '' ? (
            <span className="text-sm text-danger">Could not load this file.</span>
          ) : mime === 'application/pdf' ? (
            <iframe src={src} title={name} className="h-[70vh] w-full rounded-md bg-white" />
          ) : (
            <img src={src} alt={name} className="max-h-[70vh] max-w-full object-contain" />
          )}
        </div>
        {src && (
          <div className="flex justify-end">
            <Button asChild variant="outline">
              <a href={src} download={name}>
                Download
              </a>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
