import {
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  waitForPendingWrites,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore'

export const GAME_SETTINGS_PATH = ['settings', 'game'] as const

function gameSettingsRef(db: Firestore) {
  return doc(db, ...GAME_SETTINGS_PATH)
}

function timestampLike(value: unknown) {
  return value instanceof Timestamp
    || (typeof value === 'object' && value !== null && 'toDate' in value)
}

function parseGameSettings(value: Record<string, unknown>) {
  return typeof value.enabled === 'boolean' && timestampLike(value.updatedAt)
    ? value.enabled
    : null
}

export function listenToGameSettings(
  db: Firestore,
  onData: (value: { enabled: boolean; fromCache: boolean; exists: boolean }) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    gameSettingsRef(db),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (!snapshot.exists()) {
        onData({ enabled: false, fromCache: snapshot.metadata.fromCache, exists: false })
        return
      }

      const enabled = parseGameSettings(snapshot.data({ serverTimestamps: 'estimate' }) as Record<string, unknown>)
      if (enabled === null) {
        onError(new Error('La configuration du jeu est invalide.'))
        return
      }

      onData({ enabled, fromCache: snapshot.metadata.fromCache, exists: true })
    },
    (error) => onError(error),
  )
}

export async function ensureGameSettings(db: Firestore) {
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(gameSettingsRef(db))
    if (snapshot.exists()) return

    transaction.set(gameSettingsRef(db), {
      enabled: false,
      updatedAt: serverTimestamp(),
    })
  })
  await waitForPendingWrites(db)
}

export async function setGameEnabled(db: Firestore, enabled: boolean) {
  await setDoc(gameSettingsRef(db), {
    enabled,
    updatedAt: serverTimestamp(),
  })
  await waitForPendingWrites(db)
}
