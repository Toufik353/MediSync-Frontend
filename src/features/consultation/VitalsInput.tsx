import type { Vitals } from '@/shared/api/types'
import { bmi, bmiLabel, cn } from '@/shared/lib/utils'
import { Badge } from '@/shared/ui/primitives'

const FIELDS: {
  key: keyof Vitals
  label: string
  unit: string
  min: number
  max: number
  step?: number
  normal?: [number, number]
}[] = [
  { key: 'bpSystolic', label: 'BP systolic', unit: 'mmHg', min: 50, max: 260, normal: [90, 139] },
  { key: 'bpDiastolic', label: 'BP diastolic', unit: 'mmHg', min: 30, max: 160, normal: [60, 89] },
  { key: 'pulse', label: 'Pulse', unit: 'bpm', min: 20, max: 220, normal: [60, 100] },
  { key: 'tempC', label: 'Temp', unit: '°C', min: 30, max: 45, step: 0.1, normal: [36.1, 37.5] },
  { key: 'spo2', label: 'SpO₂', unit: '%', min: 50, max: 100, normal: [95, 100] },
  { key: 'weightKg', label: 'Weight', unit: 'kg', min: 1, max: 300, step: 0.1 },
  { key: 'heightCm', label: 'Height', unit: 'cm', min: 30, max: 250 },
]

/** Unit-aware vitals with range hints; BMI is calculated automatically. */
export function VitalsInput({
  value,
  onChange,
  readOnly,
}: {
  value: Vitals
  onChange: (v: Vitals) => void
  readOnly?: boolean
}) {
  const b = bmi(value.weightKg, value.heightCm)
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {FIELDS.map((f) => {
        const v = value[f.key]
        const out = v != null && (v < f.min || v > f.max)
        const abnormal = v != null && !out && f.normal && (v < f.normal[0] || v > f.normal[1])
        return (
          <label key={f.key} className="grid gap-1">
            <span className="text-xs font-medium text-muted-foreground">{f.label}</span>
            <div
              className={cn(
                'flex items-center rounded-md border bg-surface pr-2 focus-within:outline-2 focus-within:outline-ring',
                out && 'border-danger',
                abnormal && 'border-warning',
              )}
            >
              <input
                type="number"
                inputMode="decimal"
                min={f.min}
                max={f.max}
                step={f.step ?? 1}
                readOnly={readOnly}
                autoComplete="off"
                value={v ?? ''}
                onChange={(e) =>
                  onChange({ ...value, [f.key]: e.target.value === '' ? null : Number(e.target.value) })
                }
                className="h-9 w-full min-w-0 bg-transparent px-2 text-sm tabular-nums outline-none"
                aria-label={`${f.label} in ${f.unit}`}
                aria-invalid={out}
              />
              <span className="text-xs text-muted-foreground">{f.unit}</span>
            </div>
            {out && (
              <span className="text-[11px] text-danger">
                Range {f.min}–{f.max}
              </span>
            )}
          </label>
        )
      })}
      <div className="grid gap-1">
        <span className="text-xs font-medium text-muted-foreground">BMI (auto)</span>
        <div className="flex h-9 items-center gap-2 rounded-md bg-muted px-2 text-sm tabular-nums">
          {b ?? '—'}{' '}
          {b && <Badge variant={bmiLabel(b) === 'Normal' ? 'success' : 'warning'}>{bmiLabel(b)}</Badge>}
        </div>
      </div>
    </div>
  )
}
