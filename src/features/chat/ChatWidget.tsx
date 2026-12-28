import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Calendar, MessageCircle, RefreshCw, Send, Video, X } from 'lucide-react'
import { friendlyMessage } from '@/shared/api/client'
import { fmtTime } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/primitives'
import { chatApi, type ChatAction } from './api'
import { useChatStore } from './store'

export interface ChatWidgetProps {
  clinicSlug: string
  clinicName?: string
  mode: 'public' | 'patient'
  onBookAction?: (action: Extract<ChatAction, { kind: 'BOOK' }>) => void
}

const PUBLIC_SUGGESTIONS = [
  'Which doctors are available?',
  'Clinic timings and address',
  'Free slots today',
]

const PATIENT_SUGGESTIONS = [
  'My upcoming appointments',
  'Which doctors are available?',
  'Clinic cancellation policy',
]

export function ChatWidget({ clinicSlug, clinicName, mode, onBookAction }: ChatWidgetProps) {
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [failedText, setFailedText] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const { conversationId, messages, addMessage, setConversationId } = useChatStore()
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      inputRef.current?.focus()
    }
  }, [open])

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages, loading, open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  const sendMessage = async (text: string, isRetry = false) => {
    const trimmed = text.trim()
    if (!trimmed || loading) return

    setErrorMsg(null)
    setFailedText(null)
    if (!isRetry) {
      addMessage({
        id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        text: trimmed,
      })
      setInput('')
    }

    setLoading(true)
    try {
      const res =
        mode === 'patient'
          ? await chatApi.sendPatient({ conversationId, message: trimmed })
          : await chatApi.sendPublic(clinicSlug, { conversationId, message: trimmed })

      setConversationId(res.conversationId)
      addMessage({
        id: `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        text: res.reply,
        actions: res.actions,
      })
    } catch (err) {
      setErrorMsg(friendlyMessage(err))
      setFailedText(trimmed)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void sendMessage(input)
  }

  const handleAction = (action: ChatAction) => {
    if (action.kind === 'BOOK') {
      setOpen(false)
      if (onBookAction) {
        onBookAction(action)
      } else {
        nav(
          `/c/${clinicSlug}?doctorId=${encodeURIComponent(action.doctorId)}&day=${encodeURIComponent(action.day)}&type=${encodeURIComponent(action.type)}`,
        )
      }
      return
    }
    if (action.kind === 'JOIN_CALL') {
      setOpen(false)
      nav(`/call/${action.appointmentId}/check`)
      return
    }
    if (action.kind === 'MANAGE') {
      setOpen(false)
      nav(`/c/${clinicSlug}/manage/${action.appointmentId}`)
    }
  }

  const suggestions = mode === 'patient' ? PATIENT_SUGGESTIONS : PUBLIC_SUGGESTIONS

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {open ? (
        <section
          role="dialog"
          aria-label="Clinic assistant"
          className="flex h-[min(32rem,calc(100dvh-2rem))] w-[min(23rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border bg-surface shadow-xl"
        >
          <header className="flex items-center justify-between border-b bg-primary px-4 py-3 text-primary-foreground">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {clinicName ? `${clinicName} Assistant` : 'Clinic Assistant'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="rounded-md p-1 hover:bg-primary-foreground/15 focus-visible:outline-2 focus-visible:outline-white"
            >
              <X className="size-4" />
            </button>
          </header>

          <div className="border-b bg-muted/60 px-3 py-1.5 text-[11px] text-muted-foreground">
            AI assistant. Not medical advice. Don&apos;t share health details.
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
            {messages.length === 0 && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Ask about doctors, consultation fees, clinic timings, or free slots.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      className="rounded-full border bg-background px-2.5 py-1 text-left text-xs hover:bg-muted"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={m.role === 'user' ? 'flex justify-end' : 'flex flex-col items-start gap-1.5'}
              >
                <div
                  className={
                    m.role === 'user'
                      ? 'max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground whitespace-pre-wrap'
                      : 'max-w-[85%] rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-sm text-foreground whitespace-pre-wrap'
                  }
                >
                  {m.text}
                </div>

                {m.actions && m.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {m.actions.map((a, idx) => (
                      <Button
                        key={idx}
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => handleAction(a)}
                      >
                        {a.kind === 'BOOK' && (
                          <>
                            <Calendar className="size-3" />
                            Book {a.type} · {fmtTime(a.start)}
                          </>
                        )}
                        {a.kind === 'JOIN_CALL' && (
                          <>
                            <Video className="size-3" />
                            Join call
                          </>
                        )}
                        {a.kind === 'MANAGE' && <>Reschedule / Cancel</>}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="inline-block size-1.5 animate-pulse rounded-full bg-primary" />
                Assistant is typing…
              </div>
            )}

            {errorMsg && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-2 text-xs text-destructive">
                <span>{errorMsg}</span>
                {failedText && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-xs"
                    onClick={() => void sendMessage(failedText, true)}
                  >
                    <RefreshCw className="size-3" /> Retry
                  </Button>
                )}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t p-2.5">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              placeholder="Ask a question..."
              aria-label="Message"
              className="flex-1 rounded-lg border bg-background px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
            <Button
              type="submit"
              size="sm"
              disabled={loading || !input.trim()}
              aria-label="Send message"
            >
              <Send className="size-4" />
            </Button>
          </form>
        </section>
      ) : (
        <Button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open clinic assistant"
          className="h-12 rounded-full px-4 shadow-lg"
        >
          <MessageCircle className="size-5" />
          <span>Ask Clinic</span>
        </Button>
      )}
    </div>
  )
}
