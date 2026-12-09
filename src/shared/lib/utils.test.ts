import { describe, expect, it } from 'vitest'
import { addDays, bmi, formatMoney, istInstant, maskPhone } from './utils'

describe('utils', () => {
  it('formats paise as rupees', () => expect(formatMoney(50000)).toContain('500'))
  it('masks phone numbers, keeping the last digits', () => {
    const m = maskPhone('+919800000001')
    expect(m).not.toContain('98000000')
    expect(m.endsWith('01')).toBe(true)
  })
  it('builds IST instants', () =>
    expect(istInstant('2026-12-09', '10:30').toISOString()).toBe('2026-12-09T05:00:00.000Z'))
  it('adds clinic days across month ends', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'))
  it('computes BMI', () => expect(bmi(70, 175)).toBeCloseTo(22.9, 1))
})
