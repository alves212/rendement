import { useCallback, useEffect, useState } from 'react'
import { firebaseDb } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import type { OperatorProfile } from '../types/operator'
import { getAdministrationAccess, setRankingVisibility } from '../services/rankingVisibilityService'

export function useRankingAdministration(profile: OperatorProfile | null) {
  const { user } = useAuthStore()
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!firebaseDb || !user?.emailVerified || profile?.visa !== 'DAA') {
      setIsAdmin(false)
      setError(null)
      return () => {
        cancelled = true
      }
    }

    setLoading(true)
    void getAdministrationAccess(firebaseDb, user.uid)
      .then((authorized) => {
        if (!cancelled) setIsAdmin(authorized)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [profile, user])

  const toggleRanking = useCallback(async (enabled: boolean) => {
    if (!firebaseDb || !isAdmin) return
    setLoading(true)
    setError(null)
    try {
      await setRankingVisibility(firebaseDb, enabled)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de modifier la visibilité du classement.')
      throw reason
    } finally {
      setLoading(false)
    }
  }, [isAdmin])

  return { isAdmin, loading, error, toggleRanking }
}
