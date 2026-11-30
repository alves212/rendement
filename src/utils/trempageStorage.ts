export const TREMPAGE_RECORD_KEY = 'rendement-trempage-challenge-v1'

function storageKey(userId: string | null | undefined) {
  return userId ? `${TREMPAGE_RECORD_KEY}:${userId}` : TREMPAGE_RECORD_KEY
}

function isValidRecord(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

export function getTrempageRecord(userId?: string | null) {
  if (typeof window === 'undefined') return 0

  try {
    const raw = window.localStorage.getItem(storageKey(userId))
    if (raw === null) return 0
    const parsed = Number(raw)
    return isValidRecord(parsed) ? parsed : 0
  } catch {
    return 0
  }
}

export function saveTrempageRecord(record: number, userId?: string | null) {
  if (typeof window === 'undefined' || !isValidRecord(record)) return

  try {
    window.localStorage.setItem(storageKey(userId), String(record))
  } catch {
    // Private browsing modes may deny localStorage; the session remains playable.
  }
}

export function formatTrempageScore(score: number) {
  return Math.max(0, Math.floor(score)).toString().padStart(5, '0')
}
