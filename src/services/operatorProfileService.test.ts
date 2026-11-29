import { describe, expect, it } from 'vitest'
import { isValidVisa, normalizeVisaInput } from './operatorProfileService'

describe('operator VISA input', () => {
  it('normalizes lowercase input and keeps only three ASCII letters', () => {
    expect(normalizeVisaInput('daa')).toBe('DAA')
    expect(normalizeVisaInput('D-1AÀ')).toBe('DA')
    expect(normalizeVisaInput('ABCD')).toBe('ABC')
  })

  it('accepts only exactly three uppercase ASCII letters', () => {
    expect(isValidVisa('DAA')).toBe(true)
    expect(isValidVisa('DA')).toBe(false)
    expect(isValidVisa('DAAA')).toBe(false)
    expect(isValidVisa('ÉAA')).toBe(false)
  })
})
