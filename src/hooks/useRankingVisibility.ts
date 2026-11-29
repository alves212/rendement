import { useEffect, useState } from 'react'
import { firebaseDb } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import type { OperatorProfile } from '../types/operator'
import type { RankingVisibilityState } from '../types/ranking'
import { listenToRankingVisibility, visibilityState } from '../services/rankingVisibilityService'

export function useRankingVisibility(profile: OperatorProfile | null, syncMode: 'local' | 'cloud') {
  const { user } = useAuthStore()
  const [state, setState] = useState<RankingVisibilityState>('unknown')
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    if (!firebaseDb || !user?.emailVerified || !profile || syncMode !== 'cloud') {
      setState('unknown')
      setEnabled(false)
      return
    }

    setState('unknown')
    setEnabled(false)
    return listenToRankingVisibility(
      firebaseDb,
      (snapshot) => {
        setEnabled(snapshot.enabled)
        setState(visibilityState(snapshot.enabled, snapshot.fromCache))
      },
      () => {
        setEnabled(false)
        setState('unknown')
      },
    )
  }, [profile, syncMode, user])

  return {
    enabled,
    known: state !== 'unknown',
    state,
  }
}
