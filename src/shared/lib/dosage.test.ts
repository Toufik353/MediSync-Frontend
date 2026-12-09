import { describe, expect, it } from 'vitest'
import { parseDosage, totalQuantity } from './dosage'

describe('parseDosage', () => {
  it('reads morning-afternoon-night patterns', () => {
    expect(parseDosage('1-0-1')).toMatchObject({ pattern: '1-0-1', perDay: 2, label: '1 morning, 1 night' })
    expect(parseDosage('½-0-½')?.perDay).toBe(1)
  })
  it('reads Latin shortcuts in any case', () => {
    expect(parseDosage('bd')?.pattern).toBe('1-0-1')
    expect(parseDosage('TDS')?.perDay).toBe(3)
    expect(parseDosage('sos')?.perDay).toBeNull()
  })
  it('rejects nonsense', () => {
    expect(parseDosage('')).toBeNull()
    expect(parseDosage('0-0-0')).toBeNull()
    expect(parseDosage('twice')).toBeNull()
  })
  it('computes total quantity', () => {
    expect(totalQuantity(parseDosage('1-1-1'), 5)).toBe(15)
    expect(totalQuantity(parseDosage('SOS'), 5)).toBeNull()
  })
})
