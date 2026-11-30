import { useCallback, useEffect, useRef, useState } from 'react'
import { firebaseDb } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import type { OperatorProfile } from '../types/operator'
import type { AppearanceSyncState } from '../types/appearance'
import {
  ensureAppearanceSettings,
  listenToAppearanceSettings,
  setAppearanceIntensity,
} from '../services/appearanceService'
import { DEFAULT_GLOW_INTENSITY, normalizeGlowIntensity } from '../utils/glow'

export function useAppearanceSettings(profile: OperatorProfile | null, isAdmin: boolean) {
  const { user } = useAuthStore()
  const [confirmedIntensity, setConfirmedIntensity] = useState(DEFAULT_GLOW_INTENSITY)
  const [previewIntensity, setPreviewIntensity] = useState<number | null>(null)
  const [state, setState] = useState<AppearanceSyncState>('default')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const initializationRef = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const userId = user?.uid ?? null
    if (initializationRef.current !== userId) initializationRef.current = null

    setConfirmedIntensity(DEFAULT_GLOW_INTENSITY)
    setPreviewIntensity(null)
    setError(null)
    setSaving(false)

    if (!firebaseDb || !user?.emailVerified || !profile) {
      setState('default')
      return () => {
        cancelled = true
      }
    }

    const db = firebaseDb
    setState('default')
    return listenToAppearanceSettings(
      db,
      (snapshot) => {
        if (cancelled) return
        setConfirmedIntensity(snapshot.glowIntensity)
        setPreviewIntensity((current) => current === snapshot.glowIntensity ? null : current)
        setState(!snapshot.exists ? 'default' : snapshot.fromCache ? 'offline' : 'synced')
        setError(null)

        if (!snapshot.exists && isAdmin && initializationRef.current !== user.uid) {
          initializationRef.current = user.uid
          void ensureAppearanceSettings(db).catch(() => {
            if (!cancelled) {
              setState(navigator.onLine ? 'error' : 'offline')
              setError('Impossible d’initialiser la configuration lumineuse.')
            }
          })
        }
      },
      (reason) => {
        if (cancelled) return
        setState(navigator.onLine ? 'error' : 'offline')
        setError(reason.message || 'La configuration lumineuse est temporairement indisponible.')
      },
    )
  }, [isAdmin, profile, user])

  useEffect(() => {
    if (!firebaseDb || !user?.emailVerified || !profile || !isAdmin || previewIntensity === null || previewIntensity === confirmedIntensity) return

    const db = firebaseDb
    const timeout = window.setTimeout(() => {
      setSaving(true)
      setState('saving')
      setError(null)
      void setAppearanceIntensity(db, previewIntensity)
        .then(() => {
          setConfirmedIntensity(previewIntensity)
          setPreviewIntensity(null)
          setState('synced')
        })
        .catch(() => {
          setPreviewIntensity(null)
          setState(navigator.onLine ? 'error' : 'offline')
          setError('Impossible d’enregistrer l’intensité lumineuse.')
        })
        .finally(() => setSaving(false))
    }, 650)

    return () => window.clearTimeout(timeout)
  }, [confirmedIntensity, isAdmin, previewIntensity, profile, user])

  const changePreviewIntensity = useCallback((value: number) => {
    setPreviewIntensity(normalizeGlowIntensity(value))
    setError(null)
  }, [])

  return {
    intensity: confirmedIntensity,
    effectiveIntensity: previewIntensity ?? confirmedIntensity,
    state,
    error,
    saving,
    changePreviewIntensity,
  }
}
