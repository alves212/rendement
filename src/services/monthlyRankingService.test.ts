import { describe, expect, it } from 'vitest'
import { rankingSignature, sortRankingEntries } from './monthlyRankingService'

const day = {
  id: 'day-1',
  date: '2026-11-28',
  production: 1043,
  rebus: 86,
  rebusR7R8: 11,
  description: '',
  createdAt: '2026-11-28T00:00:00.000Z',
  updatedAt: '2026-11-28T00:00:00.000Z',
}

describe('monthly ranking calculations', () => {
  it('uses the exact official monthly total formula, including R7/R8', () => {
    expect(rankingSignature([day], '2026-11')).toBe('1043:86:11:91.66666666666666')
  })

  it('orders by the unrounded score and uses VISA as deterministic tie-breaker', () => {
    const entries = sortRankingEntries([
      { visa: 'ZZZ', rendementOfficiel: 91.66666666666667, updatedAt: null },
      { visa: 'AAA', rendementOfficiel: 91.66666666666667, updatedAt: null },
      { visa: 'MID', rendementOfficiel: 95.1, updatedAt: null },
    ])

    expect(entries.map((entry) => entry.visa)).toEqual(['MID', 'AAA', 'ZZZ'])
  })

  it('limits the displayed result to ten operators', () => {
    const entries = Array.from({ length: 11 }, (_, index) => ({
      visa: String.fromCharCode(65 + index).repeat(3),
      rendementOfficiel: 80 + index,
      updatedAt: null,
    }))

    expect(sortRankingEntries(entries)).toHaveLength(10)
    expect(sortRankingEntries(entries)[0].rendementOfficiel).toBe(90)
  })
})
