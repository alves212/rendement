import { useEffect, useRef, useState } from 'react'
import { firebaseDb } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import type { OperatorProfile } from '../types/operator'
import type { ProductionDay } from '../types/production'
import type { MonthlyRankingEntry, MonthlyRankingStatus } from '../types/ranking'
import {
  getRankingMonthsForUser,
  listenToMonthlyRanking,
  publishMonthlyRankingEntry,
  rankingSignature,
  rememberRankingMonths,
  sortRankingEntries,
} from '../services/monthlyRankingService'
import type { SyncStatus } from '../types/sync'

type UseMonthlyRankingOptions = {
  month: string
  days: ProductionDay[]
  profile: OperatorProfile | null
  syncMode: 'local' | 'cloud'
  syncStatus: SyncStatus
  rankingVisible: boolean
}

export function useMonthlyRanking({ month, days, profile, syncMode, syncStatus, rankingVisible }: UseMonthlyRankingOptions) {
  const { user } = useAuthStore()
  const [entries, setEntries] = useState<MonthlyRankingEntry[]>([])
  const [status, setStatus] = useState<MonthlyRankingStatus>('disabled')
  const [fromCache, setFromCache] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const publishedSignaturesRef = useRef(new Map<string, string>())
  const confirmedEntriesRef = useRef<MonthlyRankingEntry[]>([])

  useEffect(() => {
    publishedSignaturesRef.current.clear()
    confirmedEntriesRef.current = []
  }, [profile?.visa, user?.uid])

  useEffect(() => {
    if (!firebaseDb || !user?.emailVerified || !profile || syncMode !== 'cloud' || !rankingVisible) {
      setEntries([])
      setStatus('disabled')
      setFromCache(false)
      setError(null)
      return
    }

    setStatus('loading')
    setError(null)
    confirmedEntriesRef.current = []
    return listenToMonthlyRanking(
      firebaseDb,
      month,
      (snapshot) => {
        if (!snapshot.hasPendingWrites) {
          confirmedEntriesRef.current = snapshot.entries
        }
        setEntries(sortRankingEntries(
          snapshot.hasPendingWrites ? confirmedEntriesRef.current : snapshot.entries,
        ))
        setFromCache(snapshot.fromCache)
        setStatus(snapshot.hasPendingWrites || snapshot.fromCache ? 'offline' : 'ready')
      },
      (reason) => {
        setStatus(navigator.onLine ? 'error' : 'offline')
        setError(reason.message || 'Le classement est temporairement indisponible.')
      },
    )
  }, [month, profile, rankingVisible, syncMode, user])

  useEffect(() => {
    if (!firebaseDb || !user?.emailVerified || !profile || syncMode !== 'cloud' || syncStatus !== 'synced') return

    let cancelled = false
    const months = getRankingMonthsForUser(user.uid, days, month)

    void (async () => {
      for (const rankingMonth of months) {
        if (cancelled) return
        const signature = rankingSignature(days, rankingMonth)
        if (publishedSignaturesRef.current.get(rankingMonth) === signature) continue

        try {
          await publishMonthlyRankingEntry(firebaseDb, profile, rankingMonth, days)
          publishedSignaturesRef.current.set(rankingMonth, signature)
        } catch (reason) {
          if (!cancelled) {
            setStatus(navigator.onLine ? 'error' : 'offline')
            setError(reason instanceof Error ? reason.message : 'Le classement est temporairement indisponible.')
          }
          return
        }
      }

      if (!cancelled) rememberRankingMonths(user.uid, months)
    })()

    return () => {
      cancelled = true
    }
  }, [days, month, profile, syncMode, syncStatus, user])

  return {
    entries,
    status,
    fromCache,
    error,
  }
}
