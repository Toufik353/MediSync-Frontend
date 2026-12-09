/**
 * Dosage shortcuts for the prescription builder (FE-018).
 * Accepts '1-0-1', '1-1-1', '0-0-1', '½-0-½', 'OD', 'BD', 'TDS', 'QID', 'HS', 'SOS', 'STAT'.
 */
export interface ParsedDose {
  pattern: string // morning-afternoon-night, e.g. '1-0-1'
  label: string // human text for the Rx
  perDay: number | null
}

const SHORTCUTS: Record<string, ParsedDose> = {
  OD: { pattern: '1-0-0', label: 'Once a day', perDay: 1 },
  BD: { pattern: '1-0-1', label: 'Twice a day', perDay: 2 },
  BID: { pattern: '1-0-1', label: 'Twice a day', perDay: 2 },
  TDS: { pattern: '1-1-1', label: 'Three times a day', perDay: 3 },
  TID: { pattern: '1-1-1', label: 'Three times a day', perDay: 3 },
  QID: { pattern: '1-1-1-1', label: 'Four times a day', perDay: 4 },
  HS: { pattern: '0-0-1', label: 'At bedtime', perDay: 1 },
  SOS: { pattern: 'SOS', label: 'When needed', perDay: null },
  STAT: { pattern: 'STAT', label: 'Immediately, once', perDay: null },
}

const num = (s: string) => (s === '½' || s === '1/2' ? 0.5 : Number(s))

export function parseDosage(input: string): ParsedDose | null {
  const raw = input.trim().toUpperCase()
  if (!raw) return null
  if (SHORTCUTS[raw]) return SHORTCUTS[raw]!
  const parts = raw.split(/[-\s]+/)
  if (parts.length >= 3 && parts.length <= 4 && parts.every((p) => /^(\d(\.5)?|½|1\/2)$/.test(p))) {
    const nums = parts.map(num)
    if (nums.some((n) => Number.isNaN(n))) return null
    const perDay = nums.reduce((a, b) => a + b, 0)
    if (perDay === 0) return null
    const names = ['morning', 'afternoon', 'night', 'late night']
    const label = nums
      .map((n, i) => (n ? `${n === 0.5 ? '½' : n} ${names[i]}` : null))
      .filter(Boolean)
      .join(', ')
    return { pattern: parts.join('-'), label, perDay }
  }
  return null
}

export function totalQuantity(dose: ParsedDose | null, days: number) {
  if (!dose?.perDay || !days) return null
  return Math.ceil(dose.perDay * days)
}
