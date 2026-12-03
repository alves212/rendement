import { describe, expect, it } from 'vitest'
import { paymentColors, paymentTable } from '../constants/payment'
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

  it('keeps normal rebus separate from R7/R8 in monthly totals and charts', () => {
    const days = [
      { ...referenceDay, id: 'normal', production: 20, rebus: 3, rebusR7R8: 0 },
      { ...referenceDay, id: 'r7r8', production: 20, rebus: 0, rebusR7R8: 2 },
      { ...referenceDay, id: 'both', production: 44, rebus: 3, rebusR7R8: 2 },
      { ...referenceDay, id: 'none', production: 10, rebus: 0, rebusR7R8: 0 },
    ]

    const totals = getTotals(days)
    const bothRow = chartRows(days).find((row) => row.date === '11-28' && row.rebusTotal === 5)

    expect(totals.rebus).toBe(6)
    expect(totals.rebusR7R8).toBe(4)
    expect(totals.rebusTotal).toBe(10)
    expect(totals.conformes).toBe(84)
    expect(bothRow).toMatchObject({ rebus: 3, rebusNormal: 3, rebusR7R8: 2, rebusTotal: 5 })
    expect(bothRow?.rendementBrut).toBeCloseTo(88.6, 1)
    expect(bothRow?.rendementOfficiel).toBeCloseTo(92.9, 1)
  })

  it('keeps the visual palette aligned with official rendement bands', () => {
    expect(getRendementBand(84.99)).toBeNull()
    expect(getRendementBand(85)?.label).toBe('Rouge')
    expect(getRendementBand(91.38)?.label).toBe('Vert')
    expect(getRendementBand(91.38)?.color).toBe('#22c55e')
    expect(getRendementBand(96.49)?.label).toBe('Gris')
    expect(getRendementBand(96.5)?.label).toBe('Bleu')
    expect(getRendementBand(98.99)?.label).toBe('Bleu')
    expect(getRendementBand(99)?.label).toBe('Or')
    expect(getRendementBand(99)?.color).toBe('#D4AF37')
    expect(getRendementBand(99.01)?.label).toBe('Or')
    expect(getRendementBand(99.5)?.label).toBe('Or')
    expect(getRendementBand(100)?.label).toBe('Or')
  })

  it('keeps the financial payment palette and thresholds unchanged', () => {
    expect(paymentTable).toEqual([
      [85, 89, 91, 94, 96.5],
      [50, 50, 50, 50, 50],
      [100, 170, 210, 250, 290],
      [160, 230, 270, 310, 350],
      [220, 290, 330, 370, 410],
      [280, 350, 390, 430, 470],
    ])
    expect(paymentColors).toEqual(['#ef4444', '#facc15', '#22c55e', '#94a3b8', '#3b82f6'])
  })
})
