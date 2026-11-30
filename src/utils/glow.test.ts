import { describe, expect, it } from 'vitest'
import { getGlowShadow, glowAlpha, normalizeGlowIntensity } from './glow'

describe('glow intensity calibration', () => {
  it('keeps the default visibly close to the former purple glow', () => {
    expect(glowAlpha(85)).toBeCloseTo(0.22, 5)
    expect(glowAlpha(85)).toBeGreaterThan(0.2)
    expect(glowAlpha(100)).toBeGreaterThan(glowAlpha(85))
  })

  it('removes colored illumination at zero or without a visual band', () => {
    expect(getGlowShadow('#D4AF37', 0)).toBe('none')
    expect(getGlowShadow(null, 100)).toBe('none')
  })

  it('normalizes slider values to five-point increments', () => {
    expect(normalizeGlowIntensity(0)).toBe(0)
    expect(normalizeGlowIntensity(83)).toBe(85)
    expect(normalizeGlowIntensity(100)).toBe(100)
    expect(normalizeGlowIntensity(104)).toBe(100)
  })
})
