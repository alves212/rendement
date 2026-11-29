import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth'
import { firebaseAuth } from '../lib/firebase'
import { firebaseDb } from '../lib/firebase'
import { deleteAccountDocuments, type AccountDeletionProgress } from './accountDeletionService'
import { getOperatorProfile, isValidVisa, savePendingVisa } from './operatorProfileService'

export const MIN_PASSWORD_LENGTH = 8

export function authErrorMessage(error: unknown) {
  const code = (error as { code?: string })?.code ?? ''

  const messages: Record<string, string> = {
    'auth/email-already-in-use': 'Cette adresse e-mail est déjà utilisée.',
    'auth/invalid-credential': 'Adresse e-mail ou mot de passe incorrect.',
    'auth/invalid-email': 'Adresse e-mail invalide.',
    'auth/network-request-failed': 'Connexion impossible. Vérifiez votre réseau.',
    'auth/requires-recent-login': 'Reconnectez-vous pour confirmer cette action sensible.',
    'auth/too-many-requests': 'Trop de tentatives. Réessayez plus tard.',
    'auth/user-disabled': 'Ce compte a été désactivé.',
    'auth/user-not-found': 'Aucun compte ne correspond à cette adresse e-mail.',
    'auth/wrong-password': 'Le mot de passe est incorrect.',
    'auth/weak-password': `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`,
  }

  if (error instanceof Error && /^(La |Impossible)/.test(error.message)) return error.message
  return messages[code] ?? 'Une erreur est survenue. Réessayez plus tard.'
}

export async function configureAuthPersistence() {
  if (!firebaseAuth) return
  await setPersistence(firebaseAuth, browserLocalPersistence)
}

export async function registerWithEmail(email: string, password: string, visa: string, displayName?: string) {
  if (!firebaseAuth) throw new Error('Firebase is not configured.')
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`)
  }
  const normalizedVisa = visa.toUpperCase()
  if (!isValidVisa(normalizedVisa)) {
    throw new Error('Le visa doit être composé de trois lettres majuscules.')
  }

  const credential = await createUserWithEmailAndPassword(firebaseAuth, email, password)
  savePendingVisa(credential.user.uid, normalizedVisa)
  if (displayName) await updateProfile(credential.user, { displayName })
  await sendEmailVerification(credential.user)
  return credential.user
}

export async function loginWithEmail(email: string, password: string) {
  if (!firebaseAuth) throw new Error('Firebase is not configured.')
  const credential = await signInWithEmailAndPassword(firebaseAuth, email, password)
  return credential.user
}

export async function resendVerificationEmail(user: User) {
  await sendEmailVerification(user)
}

export async function requestPasswordReset(email: string) {
  if (!firebaseAuth) throw new Error('Firebase is not configured.')
  await sendPasswordResetEmail(firebaseAuth, email)
}

export async function logout() {
  if (!firebaseAuth) return
  await signOut(firebaseAuth)
}

export async function deleteAccount(password: string, onProgress?: (progress: AccountDeletionProgress) => void) {
  if (!firebaseAuth?.currentUser || !firebaseDb) throw new Error('Firebase is not configured.')

  const user = firebaseAuth.currentUser
  const db = firebaseDb
  if (!user.email) throw new Error('Ce compte ne possède pas d’adresse e-mail.')

  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password))

  if (user.emailVerified) {
    const profile = await getOperatorProfile(db, user.uid)
    await deleteAccountDocuments(db, user.uid, onProgress, {}, profile ?? undefined)
  }
  await deleteUser(user)
}
