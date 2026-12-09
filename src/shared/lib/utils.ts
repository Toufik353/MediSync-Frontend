import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const CLINIC_TZ = 'Asia/Kolkata'

/** Money is always paise (integer) in code and only formatted in the UI. */
export function formatMoney(paise: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(paise / 100)
}

/** API times are UTC ISO strings; they are always rendered in the clinic timezone. */
export function fmtTime(iso: string) {
  return new Intl.DateTimeFormat('en-IN', { timeZone: CLINIC_TZ, hour: 'numeric', minute: '2-digit' }).format(
    new Date(iso),
  )
}
export function fmtDate(
  iso: string,
  opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
) {
  return new Intl.DateTimeFormat('en-IN', { timeZone: CLINIC_TZ, ...opts }).format(new Date(iso))
}
export function fmtDateTime(iso: string) {
  return `${fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'short' })}, ${fmtTime(iso)}`
}

/** YYYY-MM-DD of an instant, in the clinic timezone. */
export function clinicDay(d: Date | string = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CLINIC_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(d))
  return parts
}

/** Build a UTC instant from a clinic-local date and HH:mm (India has no DST, so +05:30 is fixed). */
export function istInstant(day: string, hhmm: string) {
  return new Date(`${day}T${hhmm}:00+05:30`)
}

export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00+05:30`)
  d.setUTCDate(d.getUTCDate() + n)
  return clinicDay(d)
}

export function ageFrom(dob?: string | null) {
  if (!dob) return null
  const b = new Date(dob)
  const now = new Date()
  let a = now.getFullYear() - b.getFullYear()
  if (now < new Date(now.getFullYear(), b.getMonth(), b.getDate())) a--
  return a
}

export function maskPhone(phone: string) {
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 4) return '••••'
  return `${phone.startsWith('+') ? '+' + digits.slice(0, 2) + ' ' : ''}••••• ${digits.slice(-4)}`
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

export function bmi(weightKg?: number | null, heightCm?: number | null) {
  if (!weightKg || !heightCm) return null
  const m = heightCm / 100
  return Math.round((weightKg / (m * m)) * 10) / 10
}

export function bmiLabel(v: number) {
  if (v < 18.5) return 'Underweight'
  if (v < 25) return 'Normal'
  if (v < 30) return 'Overweight'
  return 'Obese'
}

export function downloadText(filename: string, text: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function toCsv(rows: Record<string, string | number>[]) {
  if (!rows.length) return ''
  const head = Object.keys(rows[0]!)
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  return [head.join(','), ...rows.map((r) => head.map((h) => esc(r[h] ?? '')).join(','))].join('\n')
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
