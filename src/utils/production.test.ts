import { describe, expect, it } from 'vitest'
import { isValidISODate } from './dates'
import { chartRows, getRendementBand, getTotals, normalizeDay, validateDay } from './production'

const referenceDay = {
  id: 'reference',
  date: '2026-11-28',
  production: 1043,
  rebus: 86,
  rebusR7R8: 11,
  description: '',
  createdAt: '2026-11-28T00:00:00.000Z',
  updatedAt: '2026-11-28T00:00:00.000Z',
}

describe('production calculations', () => {
  it('preserves the official and gross reference results', () => {
    const totals = getTotals([referenceDay])

    expect(totals.production).toBe(1043)
    expect(totals.rebusTotal).toBe(97)
    expect(totals.conformes).toBe(946)
    expect(totals.rendementBrut).toBeCloseTo(90.700, 2)
    expect(totals.rendementOfficiel).toBeCloseTo(91.666, 2)
  })

  it('keeps legacy records equivalent by defaulting R7/R8 and description', () => {
    const legacy = normalizeDay({ ...referenceDay, rebusR7R8: undefined, description: undefined })

    expect(legacy.rebusR7R8).toBe(0)
    expect(legacy.description).toBe('')
    expect(getTotals([legacy]).rendementOfficiel).toBe(getTotals([{ ...legacy, rebusR7R8: 0 }]).rendementOfficiel)
  })

  it('validates descriptions and keeps chart rows finite', () => {
    expect(isValidISODate('2024-02-29')).toBe(true)
    expect(isValidISODate('2023-02-29')).toBe(false)
    expect(isValidISODate('2026-04-31')).toBe(false)
    expect(isValidISODate('2026-11-28')).toBe(true)
    expect(validateDay({ date: '2023-02-29', production: 10, rebus: 1 })).toContain('date')
    expect(validateDay({ date: '2026-11-28', production: 10, rebus: 1, description: 'a'.repeat(150) })).toBeNull()
    expect(validateDay({ date: '2026-11-28', production: 10, rebus: 1, description: 'a'.repeat(151) })).toContain('150')
    expect(chartRows([{ ...referenceDay, rebusR7R8: 0 }])[0].rendementOfficiel).toBe(91.8)
  })

  it('keeps the visual palette aligned with official rendement bands', () => {
    expect(getRendementBand(91.38)).toMatchObject({ label: 'Vert', color: '#22c55e' })
  })
})
