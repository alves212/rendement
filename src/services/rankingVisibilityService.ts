import {
  doc,
  getDocFromServer,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  waitForPendingWrites,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore'
import type { RankingVisibilityState } from '../types/ranking'

export const RANKING_SETTINGS_PATH = ['settings', 'ranking'] as const
export const ADMINISTRATION_SETTINGS_PATH = ['settings', 'administration'] as const

function rankingSettingsRef(db: Firestore) {
  return doc(db, ...RANKING_SETTINGS_PATH)
}

function administrationSettingsRef(db: Firestore) {
  return doc(db, ...ADMINISTRATION_SETTINGS_PATH)
}

function timestampToIso(value: unknown) {
  if (value instanceof Timestamp) return value.toDate().toISOString()
  if (typeof value === 'object' && value && 'toDate' in value) {
    const date = (value as { toDate: () => Date }).toDate()
    return date instanceof Date ? date.toISOString() : null
  }
  return null
}

function parseRankingSetting(value: Record<string, unknown>) {
  if (typeof value.enabled !== 'boolean' || !timestampToIso(value.updatedAt)) return null
  return value.enabled
}

export function listenToRankingVisibility(
  db: Firestore,
  onData: (value: { enabled: boolean; fromCache: boolean }) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    rankingSettingsRef(db),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (!snapshot.exists()) {
        onError(new Error('La configuration du classement est indisponible.'))
        return
      }

      const enabled = parseRankingSetting(snapshot.data() as Record<string, unknown>)
      if (enabled === null) {
        onError(new Error('La configuration du classement est invalide.'))
        return
      }

      onData({ enabled, fromCache: snapshot.metadata.fromCache })
    },
    (error) => onError(error),
  )
}

export async function getAdministrationAccess(db: Firestore, userId: string) {
  try {
    const snapshot = await getDocFromServer(administrationSettingsRef(db))
    if (!snapshot.exists()) return false
    const data = snapshot.data() as Record<string, unknown>
    return data.adminUid === userId && data.adminVisa === 'DAA'
  } catch {
    return false
  }
}

export async function setRankingVisibility(db: Firestore, enabled: boolean) {
  await setDoc(rankingSettingsRef(db), {
    enabled,
    updatedAt: serverTimestamp(),
  })
  await waitForPendingWrites(db)
}

export function visibilityState(enabled: boolean, fromCache: boolean): RankingVisibilityState {
  if (fromCache) return 'offline'
  return enabled ? 'enabled' : 'disabled'
}
