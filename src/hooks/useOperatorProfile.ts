import { useCallback, useEffect, useState } from 'react'
import { firebaseDb } from '../lib/firebase'
import {
  getOperatorProfile,
  getPendingVisa,
  reserveOperatorVisa,
} from '../services/operatorProfileService'
import type { OperatorProfile } from '../types/operator'
import { useAuthStore } from '../store/authStore'

type ProfileStatus = 'idle' | 'loading' | 'ready' | 'missing' | 'unavailable'

export function useOperatorProfile() {
  const { user, initialized, authRevision } = useAuthStore()
  const [profile, setProfile] = useState<OperatorProfile | null>(null)
  const [status, setStatus] = useState<ProfileStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false

    if (!initialized || !user?.emailVerified || !firebaseDb) {
      setProfile(null)
      setStatus('idle')
      setError(null)
      return () => {
        cancelled = true
      }
    }

    setStatus('loading')
    setError(null)
    void getOperatorProfile(firebaseDb, user.uid)
      .then((nextProfile) => {
        if (cancelled) return
        setProfile(nextProfile)
        setStatus(nextProfile ? 'ready' : 'missing')
      })
      .catch((reason) => {
        if (cancelled) return
        setStatus('unavailable')
        setError(reason instanceof Error ? reason.message : 'Profil indisponible pour le moment.')
      })

    return () => {
      cancelled = true
    }
  }, [authRevision, initialized, user])

  const saveVisa = useCallback(async (visa: string) => {
    if (!firebaseDb || !user?.emailVerified) {
      throw new Error('Vérifiez votre adresse e-mail avant de confirmer votre visa.')
    }

    setSaving(true)
    setError(null)
    try {
      const nextProfile = await reserveOperatorVisa(firebaseDb, user.uid, visa)
      setProfile(nextProfile)
      setStatus('ready')
      return nextProfile
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Impossible d’enregistrer votre visa.'
      setError(message)
      throw reason
    } finally {
      setSaving(false)
    }
  }, [user])

  return {
    profile,
    status,
    error,
    saving,
    pendingVisa: user ? getPendingVisa(user.uid) : '',
    saveVisa,
  }
}
