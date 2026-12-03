import { elapsedAtPreviousScore, scoreAt } from '../game/trempage/engine'

export const TREMPAGE_RECORD_KEY = 'rendement-trempage-challenge-v1'
export const TREMPAGE_RECORD_FORMAT_VERSION = 3

type TrempageRecordEnvelope = {
  version: number
  record: number
}

function storageKey(userId: string | null | undefined) {
  return userId ? `${TREMPAGE_RECORD_KEY}:${userId}` : TREMPAGE_RECORD_KEY
}

function isValidRecord(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
}

function saveRecordEnvelope(record: number, userId?: string | null) {
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify({
      version: TREMPAGE_RECORD_FORMAT_VERSION,
      record,
    } satisfies TrempageRecordEnvelope))
  } catch {
    // Private browsing modes may deny localStorage; the session remains playable.
  }
}

export function getTrempageRecord(userId?: string | null) {
  if (typeof window === 'undefined') return 0

  try {
    const raw = window.localStorage.getItem(storageKey(userId))
    if (raw === null) return 0

    try {
      const envelope = JSON.parse(raw) as Partial<TrempageRecordEnvelope>
      if (envelope.version === TREMPAGE_RECORD_FORMAT_VERSION && isValidRecord(envelope.record)) {
        return envelope.record
      }
      if (envelope.version === 2 && isValidRecord(envelope.record)) {
        const migratedRecord = scoreAt(elapsedAtPreviousScore(envelope.record))
        saveRecordEnvelope(migratedRecord, userId)
        return migratedRecord
      }
    } catch {
      // Legacy records were stored as plain numeric strings.
    }

    const legacyScore = Number(raw)
    if (!Number.isInteger(legacyScore) || legacyScore < 0) return 0
    const migratedRecord = scoreAtLegacyRecord(legacyScore)
    saveRecordEnvelope(migratedRecord, userId)
    return migratedRecord
  } catch {
    return 0
  }
}

export function saveTrempageRecord(record: number, userId?: string | null) {
  if (typeof window === 'undefined' || !isValidRecord(record)) return

  saveRecordEnvelope(record, userId)
}

export function formatTrempageScore(score: number) {
  const clampedScore = Math.max(0, Math.min(100, Number.isFinite(score) ? score : 0))
  const truncatedScore = Math.floor(clampedScore * 10) / 10
  return `${truncatedScore.toFixed(1).replace('.', ',')} %`
}

function scoreAtLegacyRecord(legacyScore: number) {
  return scoreAt(Math.min(1000, legacyScore) / 10)
}
