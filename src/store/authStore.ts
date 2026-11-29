import { create } from 'zustand'
import { onAuthStateChanged, reload, type User } from 'firebase/auth'
import { firebaseAuth, firebaseConfigured } from '../lib/firebase'
import {
  authErrorMessage,
  configureAuthPersistence,
  deleteAccount,
  loginWithEmail,
  logout,
  registerWithEmail,
  requestPasswordReset,
  resendVerificationEmail,
} from '../services/authService'
import type { AccountDeletionProgress } from '../services/accountDeletionService'

type AuthStore = {
  user: User | null
  authRevision: number
  initialized: boolean
  loading: boolean
  configured: boolean
  error: string | null
  deletionProgress: AccountDeletionProgress | null
  initialize: () => Promise<void>
  register: (email: string, password: string, visa: string, displayName?: string) => Promise<void>
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  resendVerification: () => Promise<void>
  refreshUser: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  deleteAccount: (password: string) => Promise<void>
  clearError: () => void
}

let unsubscribeAuth: (() => void) | null = null
let initializationPromise: Promise<void> | null = null

export const useAuthStore = create<AuthStore>((set, get) => ({
  user: null,
  authRevision: 0,
  initialized: false,
  loading: false,
  configured: firebaseConfigured,
  error: null,
  deletionProgress: null,
  initialize: async () => {
    if (get().initialized || initializationPromise) return initializationPromise ?? Promise.resolve()

    if (!firebaseAuth) {
      set({ initialized: true, loading: false })
      return
    }

    initializationPromise = (async () => {
      set({ loading: true, error: null })
      try {
        await configureAuthPersistence()
        unsubscribeAuth?.()
        unsubscribeAuth = onAuthStateChanged(firebaseAuth, (user) => {
          if (!user) {
            set((state) => ({ user: null, authRevision: state.authRevision + 1, initialized: true, loading: false }))
            return
          }

          void user.getIdToken(true)
            .then(() => {
              set((state) => ({
                user: firebaseAuth?.currentUser ?? user,
                authRevision: state.authRevision + 1,
                initialized: true,
                loading: false,
              }))
            })
            .catch((error) => {
              set((state) => ({
                user,
                authRevision: state.authRevision + 1,
                initialized: true,
                loading: false,
                error: authErrorMessage(error),
              }))
            })
        })
      } catch (error) {
        set({ initialized: true, loading: false, error: authErrorMessage(error) })
      } finally {
        initializationPromise = null
      }
    })()

    return initializationPromise
  },
  register: async (email, password, visa, displayName) => {
    set({ loading: true, error: null })
    try {
      await registerWithEmail(email.trim(), password, visa, displayName?.trim())
    } catch (error) {
      const message = error instanceof Error && error.message.startsWith('Le mot de passe')
        ? error.message
        : authErrorMessage(error)
      set({ error: message })
      throw error
    } finally {
      set({ loading: false })
    }
  },
  login: async (email, password) => {
    set({ loading: true, error: null })
    try {
      await loginWithEmail(email.trim(), password)
    } catch (error) {
      set({ error: authErrorMessage(error) })
      throw error
    } finally {
      set({ loading: false })
    }
  },
  logout: async () => {
    set({ loading: true, error: null })
    try {
      await logout()
      set((state) => ({ user: null, authRevision: state.authRevision + 1 }))
    } catch (error) {
      set({ error: authErrorMessage(error) })
      throw error
    } finally {
      set({ loading: false })
    }
  },
  resendVerification: async () => {
    const user = get().user
    if (!user) return
    set({ loading: true, error: null })
    try {
      await resendVerificationEmail(user)
    } catch (error) {
      set({ error: authErrorMessage(error) })
      throw error
    } finally {
      set({ loading: false })
    }
  },
  refreshUser: async () => {
    const user = get().user
    if (!user) return
    await reload(user)
    await user.getIdToken(true)
    set((state) => ({ user: firebaseAuth?.currentUser ?? user, authRevision: state.authRevision + 1 }))
  },
  resetPassword: async (email) => {
    set({ loading: true, error: null })
    try {
      await requestPasswordReset(email.trim())
    } catch (error) {
      set({ error: authErrorMessage(error) })
      throw error
    } finally {
      set({ loading: false })
    }
  },
  deleteAccount: async (password) => {
    set({ loading: true, error: null, deletionProgress: null })
    try {
      await deleteAccount(password, (deletionProgress) => set({ deletionProgress }))
      set((state) => ({ user: null, authRevision: state.authRevision + 1, deletionProgress: null }))
    } catch (error) {
      set({ error: authErrorMessage(error) })
      throw error
    } finally {
      set({ loading: false })
    }
  },
  clearError: () => set({ error: null }),
}))
