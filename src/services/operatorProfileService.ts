import {
  doc,
  getDocFromServer,
  runTransaction,
  serverTimestamp,
  Timestamp,
  waitForPendingWrites,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import type { OperatorProfile } from '../types/operator'

export const VISA_PATTERN = /^[A-Z]{3}$/
const PENDING_VISA_PREFIX = 'rendement-pending-visa-v1:'

function profileRef(db: Firestore, userId: string) {
  return doc(db, 'users', userId, 'profile', 'identity')
}

function visaRef(db: Firestore, visa: string) {
  return doc(db, 'visas', visa)
}

function timestampToIso(value: unknown) {
  if (value instanceof Timestamp) return value.toDate().toISOString()
  if (typeof value === 'object' && value && 'toDate' in value) {
    const date = (value as { toDate: () => Date }).toDate()
    if (date instanceof Date) return date.toISOString()
  }
  return null
}

export function normalizeVisaInput(value: string) {
  return value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3)
}

export function isValidVisa(value: string): value is string {
  return VISA_PATTERN.test(value)
}

function parseProfile(value: Record<string, unknown>): OperatorProfile | null {
  if (typeof value.visa !== 'string' || !isValidVisa(value.visa)) return null
  const createdAt = timestampToIso(value.createdAt)
  if (!createdAt) return null
  return { visa: value.visa, createdAt }
}

export async function getOperatorProfile(db: Firestore, userId: string) {
  const snapshot = await getDocFromServer(profileRef(db, userId))
  return snapshot.exists() ? parseProfile(snapshot.data() as Record<string, unknown>) : null
}

export async function reserveOperatorVisa(db: Firestore, userId: string, rawVisa: string) {
  const visa = rawVisa.toUpperCase()
  if (!isValidVisa(visa)) {
    throw new Error('Le visa doit être composé de trois lettres majuscules.')
  }

  try {
    await runTransaction(db, async (transaction) => {
      const identityRef = profileRef(db, userId)
      const identitySnapshot = await transaction.get(identityRef)

      if (identitySnapshot.exists()) {
        const existing = parseProfile(identitySnapshot.data() as Record<string, unknown>)
        if (!existing) throw new Error('Le profil opérateur est invalide.')
        if (existing.visa !== visa) {
          throw new Error('Le visa confirmé ne peut pas être modifié.')
        }
        return
      }

      const createdAt = serverTimestamp()
      transaction.set(visaRef(db, visa), {
        uid: userId,
        visa,
        status: 'active',
        createdAt,
        retiredAt: null,
      })
      transaction.set(identityRef, { visa, createdAt })
    })
  } catch (error) {
    const code = (error as { code?: string })?.code
    if (code === 'permission-denied' || code === 'already-exists') {
      throw new Error('Ce visa est déjà utilisé.')
    }
    throw error
  }

  const profile = await getOperatorProfile(db, userId)
  if (!profile) throw new Error('Impossible de confirmer votre profil opérateur.')
  clearPendingVisa(userId)
  return profile
}

export async function retireOperatorIdentity(db: Firestore, userId: string) {
  const profile = await getOperatorProfile(db, userId)
  if (!profile) return

  const batch = writeBatch(db)
  batch.delete(profileRef(db, userId))
  batch.update(visaRef(db, profile.visa), {
    status: 'retired',
    retiredAt: serverTimestamp(),
  })
  await batch.commit()
  await waitForPendingWrites(db)
}

export function savePendingVisa(userId: string, visa: string) {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(`${PENDING_VISA_PREFIX}${userId}`, visa)
  } catch {
    // Session storage can be unavailable in private browsing contexts.
  }
}

export function getPendingVisa(userId: string) {
  if (typeof sessionStorage === 'undefined') return ''
  try {
    return sessionStorage.getItem(`${PENDING_VISA_PREFIX}${userId}`) ?? ''
  } catch {
    return ''
  }
}

export function clearPendingVisa(userId: string) {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.removeItem(`${PENDING_VISA_PREFIX}${userId}`)
  } catch {
    // Session storage can be unavailable in private browsing contexts.
  }
}
