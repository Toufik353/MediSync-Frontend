import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Badge, Input } from '@/shared/ui/primitives'

export const COMMON_DIAGNOSES = [
  'Viral fever',
  'Acute pharyngitis',
  'Upper respiratory infection',
  'Acute gastroenteritis',
  'Gastritis',
  'Hypertension',
  'Type 2 diabetes',
  'Migraine',
  'Urinary tract infection',
  'Allergic rhinitis',
  'Low back pain',
  'Anaemia',
]

export function DiagnosisInput({
  value,
  onChange,
  suggestions,
  readOnly,
}: {
  value: string[]
  onChange: (v: string[]) => void
  suggestions: string[]
  readOnly?: boolean
}) {
  const [text, setText] = useState('')
  const sugg = Array.from(new Set(suggestions))
    .filter((s) => !value.includes(s) && (!text || s.toLowerCase().includes(text.toLowerCase())))
    .slice(0, 6)
  const add = (d: string) => {
    if (d.trim() && !value.includes(d.trim())) onChange([...value, d.trim()])
    setText('')
  }
  return (
    <div className="grid gap-1.5">
      <label className="text-sm font-medium" htmlFor="cx-dx">
        Diagnosis
      </label>
      <div className="flex flex-wrap gap-1.5">
        {value.map((d) => (
          <Badge key={d} variant="default" className="py-1 text-sm">
            {d}
            {!readOnly && (
              <button
                type="button"
                aria-label={`Remove ${d}`}
                onClick={() => onChange(value.filter((x) => x !== d))}
              >
                <X className="size-3" />
              </button>
            )}
          </Badge>
        ))}
      </div>
      {!readOnly && (
        <>
          <Input
            id="cx-dx"
            value={text}
            autoComplete="off"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add(text)
              }
            }}
            placeholder="Type and press Enter"
          />
          <div className="flex flex-wrap gap-1">
            {sugg.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => add(s)}
                className="flex cursor-pointer items-center gap-0.5 rounded-full border px-2 py-0.5 text-xs text-muted-foreground hover:border-primary hover:text-primary"
              >
                <Plus className="size-3" /> {s}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
