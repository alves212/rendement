import { useCallback, useEffect, useState } from 'react'
import { firebaseDb } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import type { OperatorProfile } from '../types/operator'
import type { GameSettingState } from '../types/game'
import { ensureGameSettings, listenToGameSettings, setGameEnabled } from '../services/gameSettingsService'

export function useGameAvailability(profile: OperatorProfile | null, isAdmin: boolean) {
  const { user } = useAuthStore()
  const [enabled, setEnabled] = useState(false)
  const [known, setKnown] = useState(false)
  const [state, setState] = useState<GameSettingState>('unknown')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const userId = user?.uid ?? null

    setEnabled(false)
    setKnown(false)
    setState('unknown')
    setError(null)

    if (!firebaseDb || !user?.emailVerified || !profile) {
      return () => {
        cancelled = true
      }
    }

    const db = firebaseDb
    return listenToGameSettings(
      db,
      (snapshot) => {
        if (cancelled) return
        setEnabled(snapshot.enabled)
        setKnown(true)
        setState(snapshot.fromCache ? 'offline' : snapshot.enabled ? 'enabled' : 'disabled')
        setError(null)

        if (!snapshot.exists && isAdmin && userId) {
          void ensureGameSettings(db).catch(() => {
            if (!cancelled) {
              setState(navigator.onLine ? 'error' : 'offline')
              setError('Impossible d’initialiser la configuration du jeu.')
            }
          })
        }
      },
      (reason) => {
        if (cancelled) return
        setKnown(false)
        setState(navigator.onLine ? 'error' : 'offline')
        setError(reason.message || 'La disponibilité du jeu est temporairement indisponible.')
      },
    )
  }, [isAdmin, profile, user])

  const toggleGame = useCallback(async (nextEnabled: boolean) => {
    if (!firebaseDb || !isAdmin) return
    setLoading(true)
    setState('saving')
    setError(null)
    try {
      await setGameEnabled(firebaseDb, nextEnabled)
      setEnabled(nextEnabled)
      setKnown(true)
      setState(nextEnabled ? 'enabled' : 'disabled')
    } catch (reason) {
      setState(navigator.onLine ? 'error' : 'offline')
      setError(reason instanceof Error ? reason.message : 'Impossible de modifier la disponibilité du jeu.')
      throw reason
    } finally {
      setLoading(false)
    }
  }, [isAdmin])

  return { enabled, known, state, loading, error, toggleGame }
}
