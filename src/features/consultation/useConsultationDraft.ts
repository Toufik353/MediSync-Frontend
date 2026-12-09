import { useCallback, useEffect, useRef, useState } from 'react'
import type { Prescription, RxItem, Visit } from '@/shared/api/types'
import { saveRx, saveVisit, type ConsultationPayload } from '@/shared/api/queries'

export type VisitDraft = Pick<Visit, 'vitals' | 'complaints' | 'examination' | 'diagnosis' | 'notes'>

/**
 * Local draft of the visit + prescription with server autosave every 10 s (and on demand).
 * Drafts are only kept on the server (BE-026), never in browser storage.
 */
export function useConsultationDraft(data: ConsultationPayload | undefined) {
  const [visit, setVisit] = useState<VisitDraft | null>(null)
  const [items, setItems] = useState<RxItem[]>([])
  const [advice, setAdvice] = useState('')
  const [dirty, setDirty] = useState(false)
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  const loadedFor = useRef<string | null>(null)
  const rx: Prescription | null = data?.prescription ?? null
  const editableRx = rx?.status === 'draft'

  useEffect(() => {
    if (!data) return
    const key = `${data.visit.id}:${data.prescription?.id}`
    if (loadedFor.current === key) return
    loadedFor.current = key
    const v = data.visit
    setVisit({
      vitals: v.vitals,
      complaints: v.complaints,
      examination: v.examination,
      diagnosis: v.diagnosis,
      notes: v.notes,
    })
    setItems(data.prescription?.items ?? [])
    setAdvice(data.prescription?.advice ?? '')
    setDirty(false)
  }, [data])

  const latest = useRef({ visit, items, advice, dirty })
  latest.current = { visit, items, advice, dirty }

  const save = useCallback(async () => {
    if (!data || !latest.current.dirty || !latest.current.visit) return true
    setSaving(true)
    try {
      const snapshot = latest.current
      await Promise.all([
        data.visit.status === 'draft' ? saveVisit(data.visit.id, snapshot.visit!) : Promise.resolve(),
        editableRx ? saveRx(rx!.id, { items: snapshot.items, advice: snapshot.advice }) : Promise.resolve(),
      ])
      // Only clear dirty if nothing changed while saving.
      if (
        latest.current.visit === snapshot.visit &&
        latest.current.items === snapshot.items &&
        latest.current.advice === snapshot.advice
      )
        setDirty(false)
      setSavedAt(new Date())
      setError(false)
      return true
    } catch {
      setError(true)
      return false
    } finally {
      setSaving(false)
    }
  }, [data, editableRx, rx])

  useEffect(() => {
    const t = setInterval(() => void save(), 10_000)
    return () => clearInterval(t)
  }, [save])

  // Don't lose the last few seconds of typing when the doctor leaves the screen or closes the tab.
  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && void saveRef.current()
    const onUnload = (e: BeforeUnloadEvent) => {
      if (latest.current.dirty) {
        void saveRef.current()
        e.preventDefault()
      }
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('beforeunload', onUnload)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('beforeunload', onUnload)
      void saveRef.current()
    }
  }, [])

  return {
    visit,
    items,
    advice,
    dirty,
    saving,
    savedAt,
    error,
    editableRx,
    setVisit: (v: VisitDraft) => (setVisit(v), setDirty(true)),
    setItems: (i: RxItem[]) => (setItems(i), setDirty(true)),
    setAdvice: (a: string) => (setAdvice(a), setDirty(true)),
    save,
  }
}
