import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  waitForPendingWrites,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore'
import type { OperatorProfile } from '../types/operator'
import type { MonthlyRankingEntry, MonthlyRankingSnapshot } from '../types/ranking'
import type { ProductionDay } from '../types/production'
import { daysForMonth, getTotals } from '../utils/production'

const VISA_PATTERN = /^[A-Z]{3}$/
const RANKING_MONTHS_PREFIX = 'rendement-ranking-months-v1:'

function entryRef(db: Firestore, month: string, visa: string) {
  return doc(db, 'rankings', month, 'entries', visa)
}

function timestampToIso(value: unknown) {
  if (value instanceof Timestamp) return value.toDate().toISOString()
  if (typeof value === 'object' && value && 'toDate' in value) {
    const date = (value as { toDate: () => Date }).toDate()
    return date instanceof Date ? date.toISOString() : null
  }
  return null
}

function parseEntry(value: Record<string, unknown>): MonthlyRankingEntry | null {
  if (
    typeof value.visa !== 'string' ||
    !VISA_PATTERN.test(value.visa) ||
    typeof value.rendementOfficiel !== 'number' ||
    !Number.isFinite(value.rendementOfficiel) ||
    value.rendementOfficiel < 0 ||
    value.rendementOfficiel > 100
  ) {
    return null
  }

  return {
    visa: value.visa,
    rendementOfficiel: value.rendementOfficiel,
    updatedAt: timestampToIso(value.updatedAt),
  }
}

export function rankingSignature(days: ProductionDay[], month: string) {
  const totals = getTotals(daysForMonth(days, month))
  return `${totals.production}:${totals.rebus}:${totals.rebusR7R8}:${totals.rendementOfficiel}`
}

export function sortRankingEntries(entries: MonthlyRankingEntry[]) {
  return [...entries]
    .sort((left, right) =>
      right.rendementOfficiel - left.rendementOfficiel || left.visa.localeCompare(right.visa),
    )
    .slice(0, 10)
}

export function listenToMonthlyRanking(
  db: Firestore,
  month: string,
  onData: (snapshot: MonthlyRankingSnapshot) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'rankings', month, 'entries'),
    { includeMetadataChanges: true },
    (snapshot) => {
      const entries = snapshot.docs
        .map((rankingDoc) => parseEntry(rankingDoc.data() as Record<string, unknown>))
        .filter((entry): entry is MonthlyRankingEntry => entry !== null)

      onData({
        entries,
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      })
    },
    (error) => onError(error),
  )
}

export async function publishMonthlyRankingEntry(
  db: Firestore,
  profile: OperatorProfile,
  month: string,
  days: ProductionDay[],
) {
  const totals = getTotals(daysForMonth(days, month))
  const reference = entryRef(db, month, profile.visa)

  if (totals.production === 0) {
    const snapshot = await getDocFromServer(reference)
    if (snapshot.exists()) await deleteDoc(reference)
  } else {
    await setDoc(reference, {
      visa: profile.visa,
      rendementOfficiel: totals.rendementOfficiel,
      updatedAt: serverTimestamp(),
    })
  }

  await waitForPendingWrites(db)
}

function readPublishedMonths(userId: string) {
  if (typeof localStorage === 'undefined') return []
  try {
    const parsed = JSON.parse(localStorage.getItem(`${RANKING_MONTHS_PREFIX}${userId}`) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((month): month is string => /^\d{4}-\d{2}$/.test(month)) : []
  } catch {
    return []
  }
}

function writePublishedMonths(userId: string, months: string[]) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(`${RANKING_MONTHS_PREFIX}${userId}`, JSON.stringify(months.sort()))
  } catch {
    // Ranking metadata is an optimization; publishing remains functional without it.
  }
}

export function getRankingMonthsForUser(userId: string, days: ProductionDay[], currentMonth: string) {
  return Array.from(new Set([
    ...readPublishedMonths(userId),
    currentMonth,
    ...days.map((day) => day.date.slice(0, 7)),
  ])).sort()
}

export function rememberRankingMonths(userId: string, months: string[]) {
  writePublishedMonths(userId, Array.from(new Set([...readPublishedMonths(userId), ...months])))
}

export function clearRankingMonths(userId: string) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(`${RANKING_MONTHS_PREFIX}${userId}`)
  } catch {
    // Storage can be unavailable in private browsing contexts.
  }
}

export async function deleteOperatorRankingEntriesForMonths(
  db: Firestore,
  visa: string,
  months: string[],
) {
  for (const month of months.filter((value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value))) {
    const reference = entryRef(db, month, visa)
    const snapshot = await getDocFromServer(reference)
    if (!snapshot.exists()) continue
    const batch = writeBatch(db)
    batch.delete(reference)
    await batch.commit()
  }

  await waitForPendingWrites(db)
}
