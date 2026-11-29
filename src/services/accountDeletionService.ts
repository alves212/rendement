import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  serverTimestamp,
  setDoc,
  waitForPendingWrites,
  writeBatch,
  type Firestore,
  type Timestamp,
  type Unsubscribe,
  onSnapshot,
} from 'firebase/firestore'
import type { OperatorProfile } from '../types/operator'
import { clearRankingMonths, deleteOperatorRankingEntriesForMonths } from './monthlyRankingService'
import { retireOperatorIdentity } from './operatorProfileService'

export const ACCOUNT_DELETION_BATCH_SIZE = 450

export type AccountDeletionState = {
  status: 'deleting'
  requestedAt: Timestamp
  updatedAt: Timestamp
  totalCount: number
  deletedCount: number
  rankingMonths?: string[]
}

export type AccountDeletionProgress = {
  totalCount: number
  deletedCount: number
  remainingCount: number
  resumed: boolean
}

export type AccountDeletionHooks = {
  afterBatch?: (progress: AccountDeletionProgress) => void | Promise<void>
}

function deletionRef(db: Firestore, userId: string) {
  return doc(db, 'users', userId, 'accountState', 'deletion')
}

function daysRef(db: Firestore, userId: string) {
  return collection(db, 'users', userId, 'productionDays')
}

function parseState(value: Record<string, unknown>): AccountDeletionState | null {
  if (
    value.status !== 'deleting' ||
    typeof value.totalCount !== 'number' ||
    !Number.isInteger(value.totalCount) ||
    typeof value.deletedCount !== 'number' ||
    !Number.isInteger(value.deletedCount) ||
    !value.requestedAt ||
    !value.updatedAt
  ) {
    return null
  }

  return {
    ...(value as AccountDeletionState),
    rankingMonths: Array.isArray(value.rankingMonths)
      ? value.rankingMonths.filter((month): month is string => /^\d{4}-(0[1-9]|1[0-2])$/.test(month))
      : [],
  }
}

export async function getAccountDeletionState(db: Firestore, userId: string) {
  const snapshot = await getDocFromServer(deletionRef(db, userId))
  return snapshot.exists() ? parseState(snapshot.data() as Record<string, unknown>) : null
}

export function listenToAccountDeletion(
  db: Firestore,
  userId: string,
  onData: (state: AccountDeletionState | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    deletionRef(db, userId),
    (snapshot) => onData(snapshot.exists() ? parseState(snapshot.data() as Record<string, unknown>) : null),
    (error) => onError(error),
  )
}

async function ensureDeletionState(db: Firestore, userId: string): Promise<{ state: AccountDeletionState; resumed: boolean }> {
  const existing = await getAccountDeletionState(db, userId)
  if (existing) {
    return { state: existing, resumed: true }
  }

  const snapshot = await getDocsFromServer(daysRef(db, userId))
  const totalCount = snapshot.size
  const rankingMonths = Array.from(new Set(snapshot.docs.map((day) => day.data().date).filter((date): date is string => typeof date === 'string').map((date) => date.slice(0, 7))))

  await setDoc(
    deletionRef(db, userId),
    {
      status: 'deleting',
      requestedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      totalCount,
      deletedCount: 0,
      rankingMonths,
    },
    { merge: false },
  )
  await waitForPendingWrites(db)

  const state = await getAccountDeletionState(db, userId)
  if (!state) throw new Error('Impossible d’initialiser la suppression du compte.')
  return { state, resumed: existing !== null }
}

export async function deleteAccountDocuments(
  db: Firestore,
  userId: string,
  onProgress?: (progress: AccountDeletionProgress) => void,
  hooks: AccountDeletionHooks = {},
  operatorProfile?: OperatorProfile,
) {
  const { state, resumed } = await ensureDeletionState(db, userId)
  let deletedCount = state.deletedCount
  let totalCount = state.totalCount
  const rankingMonths = new Set(state.rankingMonths ?? [])

  onProgress?.({ totalCount, deletedCount, remainingCount: Math.max(totalCount - deletedCount, 0), resumed })

  while (true) {
    const snapshot = await getDocsFromServer(daysRef(db, userId))
    totalCount = Math.max(totalCount, deletedCount + snapshot.size)
    snapshot.docs.forEach((day) => {
      const date = day.data().date
      if (typeof date === 'string') rankingMonths.add(date.slice(0, 7))
    })
    if (snapshot.empty) break

    const batch = writeBatch(db)
    snapshot.docs.slice(0, ACCOUNT_DELETION_BATCH_SIZE).forEach((productionDoc) => batch.delete(productionDoc.ref))
    const batchSize = Math.min(snapshot.size, ACCOUNT_DELETION_BATCH_SIZE)
    await batch.commit()
    deletedCount += batchSize

    await setDoc(
      deletionRef(db, userId),
      {
        status: 'deleting',
        updatedAt: serverTimestamp(),
        totalCount,
        deletedCount,
        rankingMonths: Array.from(rankingMonths),
      },
      { merge: true },
    )
    await waitForPendingWrites(db)
    const progress = { totalCount, deletedCount, remainingCount: Math.max(totalCount - deletedCount, 0), resumed }
    await hooks.afterBatch?.(progress)
    onProgress?.(progress)
  }

  const verification = await getDocsFromServer(daysRef(db, userId))
  if (!verification.empty) {
    throw new Error('La vérification serveur a trouvé des journées restantes.')
  }

  if (operatorProfile) {
    await deleteOperatorRankingEntriesForMonths(db, operatorProfile.visa, Array.from(rankingMonths))
    clearRankingMonths(userId)
    await retireOperatorIdentity(db, userId)
  }

  onProgress?.({ totalCount, deletedCount, remainingCount: 0, resumed })
  return { totalCount, deletedCount }
}
