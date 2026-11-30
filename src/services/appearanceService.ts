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
import { DEFAULT_GLOW_INTENSITY } from '../utils/glow'

export const APPEARANCE_SETTINGS_PATH = ['settings', 'appearance'] as const

function appearanceSettingsRef(db: Firestore) {
  return doc(db, ...APPEARANCE_SETTINGS_PATH)
}

function isValidGlowIntensity(value: unknown): value is number {
  return typeof value === 'number'
    && Number.isInteger(value)
    && value >= 0
    && value <= 100
    && value % 5 === 0
}

function parseAppearanceSettings(value: Record<string, unknown>) {
  const updatedAt = value.updatedAt
  const hasTimestamp = updatedAt instanceof Timestamp
    || (typeof updatedAt === 'object' && updatedAt !== null && 'toDate' in updatedAt)
  if (!isValidGlowIntensity(value.glowIntensity) || !hasTimestamp) return null
  return value.glowIntensity
}

export function listenToAppearanceSettings(
  db: Firestore,
  onData: (value: { glowIntensity: number; fromCache: boolean; exists: boolean }) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    appearanceSettingsRef(db),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (!snapshot.exists()) {
        onData({
          glowIntensity: DEFAULT_GLOW_INTENSITY,
          fromCache: snapshot.metadata.fromCache,
          exists: false,
        })
        return
      }

      const glowIntensity = parseAppearanceSettings(snapshot.data() as Record<string, unknown>)
      if (glowIntensity === null) {
        onError(new Error('La configuration lumineuse est invalide.'))
        return
      }

      onData({
        glowIntensity,
        fromCache: snapshot.metadata.fromCache,
        exists: true,
      })
    },
    (error) => onError(error),
  )
}

export async function ensureAppearanceSettings(db: Firestore) {
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(appearanceSettingsRef(db))
    if (snapshot.exists()) return

    transaction.set(appearanceSettingsRef(db), {
      glowIntensity: DEFAULT_GLOW_INTENSITY,
      updatedAt: serverTimestamp(),
    })
  })
  await waitForPendingWrites(db)
}

export async function setAppearanceIntensity(db: Firestore, glowIntensity: number) {
  await setDoc(appearanceSettingsRef(db), {
    glowIntensity,
    updatedAt: serverTimestamp(),
  })
  await waitForPendingWrites(db)
}
