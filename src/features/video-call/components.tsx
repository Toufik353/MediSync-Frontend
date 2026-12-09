import { useEffect, useRef, useState } from 'react'
import { FileText, Paperclip, Send, Signal, SignalLow, SignalMedium, WifiOff, Loader2 } from 'lucide-react'
import type { ChatMessage, Quality } from './callSession'
import { cn, fmtTime } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/primitives'
import { FileViewer, uploadFile } from '@/shared/ui/files'
import { toastError } from '@/shared/api/client'

export function VideoTile({
  stream,
  muted,
  mirror,
  className,
  label,
}: {
  stream: MediaStream | null
  muted?: boolean
  mirror?: boolean
  className?: string
  label?: string
}) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream
  }, [stream])
  return (
    <div className={cn('relative overflow-hidden bg-slate-900', className)}>
      {/* playsInline + muted autoplay are needed for iOS Safari */}
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={muted}
        className={cn('size-full object-cover', mirror && '-scale-x-100')}
        aria-label={label}
      />
      {label && (
        <span className="absolute bottom-2 left-2 rounded bg-black/50 px-2 py-0.5 text-xs text-white">
          {label}
        </span>
      )}
    </div>
  )
}

export function QualityBadge({ quality, rtt }: { quality: Quality; rtt?: number }) {
  const map = {
    good: { icon: <Signal />, text: 'Good', cls: 'text-emerald-400' },
    fair: { icon: <SignalMedium />, text: 'Fair', cls: 'text-amber-400' },
    poor: { icon: <SignalLow />, text: 'Poor', cls: 'text-red-400' },
    unknown: { icon: <Signal />, text: '…', cls: 'text-slate-400' },
  }[quality]
  return (
    <span
      className={cn(
        'flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-xs [&_svg]:size-3.5',
        map.cls,
      )}
      title={rtt ? `${rtt} ms` : undefined}
    >
      {map.icon} {map.text}
    </span>
  )
}

export function ReconnectingOverlay({
  since,
  onRejoin,
  canRejoin,
}: {
  since: number | null
  onRejoin?: () => void
  canRejoin: boolean
}) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const long = since != null && now - since > 30_000
  return (
    <div
      className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/70 text-white"
      role="status"
    >
      {long ? <WifiOff className="size-8" /> : <Loader2 className="size-8 animate-spin" />}
      <p className="text-lg">{long ? 'Connection lost' : 'Reconnecting…'}</p>
      {long && canRejoin && onRejoin && (
        <Button onClick={onRejoin} variant="secondary">
          Rejoin call
        </Button>
      )}
    </div>
  )
}

/** In-call chat and file sharing (FE-025). Files go to storage first; only the file id travels in the message. */
export function ChatPanel({
  messages,
  me,
  onSend,
  auth,
  onFileShared,
  className,
}: {
  messages: ChatMessage[]
  me: 'doctor' | 'patient'
  onSend: (m: { text?: string; file?: ChatMessage['file'] }) => void
  auth: 'staff' | 'patient'
  onFileShared?: (f: { fileId: string; name: string; mime: string; size: number }) => Promise<void>
  className?: string
}) {
  const [text, setText] = useState('')
  const [uploading, setUploading] = useState(false)
  const [view, setView] = useState<ChatMessage['file'] | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])
  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div className="flex-1 space-y-2 overflow-y-auto p-3" aria-live="polite">
        {!messages.length && (
          <p className="text-center text-sm text-muted-foreground">
            Messages and files shared here are saved to the patient’s record.
          </p>
        )}
        {messages.map((m) => (
          <div key={m.id} className={cn('flex', m.from === me ? 'justify-end' : 'justify-start')}>
            <div
              className={cn(
                'max-w-[80%] rounded-lg px-3 py-2 text-sm',
                m.from === me ? 'bg-primary text-white' : 'bg-muted',
              )}
            >
              {m.text}
              {m.file && (
                <button
                  type="button"
                  onClick={() => setView(m.file!)}
                  className="flex items-center gap-1.5 underline"
                >
                  <FileText className="size-4" /> {m.file.name}
                </button>
              )}
              <div
                className={cn(
                  'mt-0.5 text-[10px]',
                  m.from === me ? 'text-white/70' : 'text-muted-foreground',
                )}
              >
                {fmtTime(m.at)}
              </div>
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form
        className="flex items-center gap-2 border-t p-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          onSend({ text: text.trim() })
          setText('')
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,image/*"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            setUploading(true)
            try {
              const up = await uploadFile(f, undefined, auth)
              await onFileShared?.(up)
              onSend({ file: { fileId: up.fileId, name: up.name, mime: up.mime } })
            } catch (err) {
              toastError(err)
            } finally {
              setUploading(false)
            }
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Share a file"
          loading={uploading}
          onClick={() => fileRef.current?.click()}
        >
          {!uploading && <Paperclip />}
        </Button>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a message"
          aria-label="Message"
          autoComplete="off"
          className="h-9 min-w-0 flex-1 rounded-md border bg-surface px-3 text-sm outline-none focus:border-primary"
        />
        <Button type="submit" size="icon-sm" aria-label="Send">
          <Send />
        </Button>
      </form>
      {view && (
        <FileViewer
          open
          fileId={view.fileId}
          name={view.name}
          mime={view.mime}
          auth={auth}
          onOpenChange={(o) => !o && setView(null)}
        />
      )}
    </div>
  )
}
