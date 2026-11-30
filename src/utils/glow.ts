export const DEFAULT_GLOW_INTENSITY = 85

export function normalizeGlowIntensity(value: number) {
  if (!Number.isFinite(value)) return DEFAULT_GLOW_INTENSITY
  return Math.max(0, Math.min(100, Math.round(value / 5) * 5))
}

export function glowAlpha(intensity: number) {
  const normalized = Math.max(0, Math.min(100, intensity))
  if (normalized === 0) return 0

  // The old purple shadow used alpha 0.20. At the default 85%, the new
  // palette is calibrated to be approximately 10% more perceptible.
  return Math.min(0.3, 0.22 * (normalized / DEFAULT_GLOW_INTENSITY))
}

export function hexToRgba(hex: string, alpha: number) {
  const normalized = hex.replace('#', '')
  if (!/^[\da-f]{6}$/i.test(normalized)) return 'rgba(0, 0, 0, 0)'

  const red = Number.parseInt(normalized.slice(0, 2), 16)
  const green = Number.parseInt(normalized.slice(2, 4), 16)
  const blue = Number.parseInt(normalized.slice(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

export function getGlowShadow(color: string | null | undefined, intensity: number) {
  const alpha = glowAlpha(intensity)
  if (!color || alpha === 0) return 'none'
  return `0 24px 80px ${hexToRgba(color, alpha)}`
}
