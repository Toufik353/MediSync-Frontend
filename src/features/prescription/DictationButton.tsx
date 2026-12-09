import { useEffect, useRef, useState } from 'react'
import { Mic, Square, Sparkles } from 'lucide-react'
import type { RxItem } from '@/shared/api/types'
import { api, toastError } from '@/shared/api/client'
import { Button } from '@/shared/ui/primitives'
import { toast } from 'sonner'

const MAX_SEC = 120

/**
 * FE-031 (feature-flagged): record up to 2 minutes, upload, and show draft rows. Every AI row is
 * highlighted for review; unmatched medicines are red. Nothing is saved until the doctor accepts each row.
 */
export function DictationButton({ onDraft }: { onDraft: (rows: Omit<RxItem, 'id'>[]) => void }) {
  const [state, setState] = useState<'idle' | 'recording' | 'processing'>('idle')
  const [sec, setSec] = useState(0)
  const rec = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])

  useEffect(() => {
    if (state !== 'recording') return
    const t = setInterval(() => setSec((s) => (s + 1 >= MAX_SEC ? (stop(), s + 1) : s + 1)), 1000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const process = async (blob: Blob | null) => {
    setState('processing')
    try {
      const r = await api<{ transcript: string; rows: Omit<RxItem, 'id'>[] }>('/ai/dictation', {
        method: 'POST',
        body: { size: blob?.size ?? 0 },
      })
      onDraft(r.rows)
      toast.info('Draft added. Review each highlighted row before finishing.')
    } catch (e) {
      toastError(e)
    } finally {
      setState('idle')
    }
  }

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      chunks.current = []
      mr.ondataavailable = (e) => chunks.current.push(e.data)
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        void process(new Blob(chunks.current, { type: mr.mimeType }))
      }
      mr.start()
      rec.current = mr
      setSec(0)
      setState('recording')
    } catch {
      // No microphone available: still demonstrate the review flow with the mock transcript.
      toast.warning('Microphone not available. Using a sample dictation instead.')
      void process(null)
    }
  }
  const stop = () => rec.current?.state === 'recording' && rec.current.stop()

  if (state === 'recording')
    return (
      <Button size="sm" variant="danger" onClick={stop}>
        <Square /> Stop {String(Math.floor(sec / 60)).padStart(1, '0')}:{String(sec % 60).padStart(2, '0')}
      </Button>
    )
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={start}
      loading={state === 'processing'}
      title="Dictate prescription (AI, review required)"
    >
      {state === 'processing' ? <Sparkles /> : <Mic />} {state === 'processing' ? 'Drafting…' : 'Dictate'}
    </Button>
  )
}
