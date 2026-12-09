import { useEffect, useState } from 'react'
import { CloudOff, Loader2 } from 'lucide-react'

export function SaveIndicator({
  saving,
  savedAt,
  dirty,
  error,
}: {
  saving: boolean
  savedAt: Date | null
  dirty: boolean
  error: boolean
}) {
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 5000)
    return () => clearInterval(t)
  }, [])
  if (error)
    return (
      <span className="flex items-center gap-1.5 text-xs text-danger">
        <CloudOff className="size-3.5" /> Not saved. Retrying…
      </span>
    )
  if (saving)
    return (
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" /> Saving…
      </span>
    )
  if (dirty)
    return <span className="text-xs text-muted-foreground">Unsaved changes · autosaves every 10 s</span>
  if (savedAt) {
    const s = Math.round((Date.now() - savedAt.getTime()) / 1000)
    return (
      <span className="text-xs text-success">
        Saved {s < 5 ? 'just now' : s < 60 ? `${s}s ago` : `${Math.round(s / 60)} min ago`}
      </span>
    )
  }
  return <span className="text-xs text-muted-foreground">All changes saved</span>
}
