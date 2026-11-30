import { describe, expect, it } from 'vitest'
import { formatTrempageScore, TREMPAGE_RECORD_KEY } from './trempageStorage'

describe('Trempage Challenge local record', () => {
  it('formats records with five digits and keeps a dedicated key', () => {
    expect(formatTrempageScore(42)).toBe('00042')
    expect(formatTrempageScore(196)).toBe('00196')
    expect(TREMPAGE_RECORD_KEY).toBe('rendement-trempage-challenge-v1')
    expect(TREMPAGE_RECORD_KEY).not.toBe('rendement-production-v1')
  })
})
