import { useEffect, useRef, useState } from 'react'
import { firebaseDb } from '../lib/firebase'
import {
  listenToAccountDeletion,
  type AccountDeletionState,
} from '../services/accountDeletionService'
import {
  createLocalBackup,
  dayContentEqual,
  listenToProductionDays,
  prepareFirestoreLogout,
  writeTombstone,
  writeProductionDay,
  type CloudSnapshot,
} from '../services/productionSyncService'
import { useAuthStore } from '../store/authStore'
import { useProductionStore } from '../store/productionStore'
import type { ProductionDay } from '../types/production'
import type { SyncConflict } from '../types/sync'
import { findSyncConflicts, mergeMigrationDays } from '../services/syncPolicy'

type MigrationPrompt = {
  localDays: ProductionDay[]
  remoteDays: ProductionDay[]
  conflicts: SyncConflict[]
}

type StoredRecord = {
  day: ProductionDay
  revision: number
  deletedAt: string | null
}

type PendingWrite = {
  day: ProductionDay
  baseRevision: number
  deleted: boolean
  attempted: boolean
}

const MIGRATION_STATE_KEY = 'rendement-cloud-migration-v1'

type MigrationState = Record<string, 'imported' | 'remote' | 'later'>

function readMigrationState(): MigrationState {
  if (typeof localStorage === 'undefined') return {}
  try {
    const parsed = JSON.parse(localStorage.getItem(MIGRATION_STATE_KEY) ?? '{}') as unknown
    return parsed && typeof parsed === 'object' ? parsed as MigrationState : {}
  } catch {
    return {}
  }
}

function writeMigrationState(userId: string, decision: MigrationState[string]) {
  if (typeof localStorage === 'undefined') return
  const state = readMigrationState()
  localStorage.setItem(MIGRATION_STATE_KEY, JSON.stringify({ ...state, [userId]: decision }))
}

function mapRecords(snapshot: CloudSnapshot) {
  return new Map(Object.entries(snapshot.records))
}

export function useCloudSync({ profileReady = true }: { profileReady?: boolean } = {}) {
  const { user, initialized, authRevision } = useAuthStore()
  const {
    activeUserId,
    cloudDays,
    cloudDeletedDays,
    cloudDeletionInProgress,
    days: localDays,
    syncMode,
    syncStatus,
    setCloudMode,
    setCloudSnapshot,
    replaceCloudDays,
    clearCloudSession,
    markCloudDeleted,
    setCloudDeletionInProgress,
    setSyncStatus,
  } = useProductionStore()
  const [migration, setMigration] = useState<MigrationPrompt | null>(null)
  const [conflicts, setConflicts] = useState<SyncConflict[]>([])
  const [deletionState, setDeletionState] = useState<AccountDeletionState | null>(null)
  const [retryEpoch, setRetryEpoch] = useState(0)
  const unsubscribeRef = useRef<(() => void) | null>(null)
  const firstSnapshotRef = useRef(false)
  const lastSyncedRef = useRef(new Map<string, StoredRecord>())
  const remoteDaysRef = useRef<ProductionDay[]>([])
  const pendingWritesRef = useRef(new Map<string, PendingWrite>())
  const blockedIdsRef = useRef(new Set<string>())
  const writeQueueRef = useRef(Promise.resolve())
  const localDaysRef = useRef(localDays)
  const cloudDaysRef = useRef(cloudDays)
  const cloudDeletedDaysRef = useRef(cloudDeletedDays)
  const syncModeRef = useRef(syncMode)
  const syncStatusRef = useRef(useProductionStore.getState().syncStatus)
  const failedIdsRef = useRef(new Set<string>())
  const offlineFailedIdsRef = useRef(new Set<string>())
  const writingIdsRef = useRef(new Set<string>())

  useEffect(() => {
    localDaysRef.current = localDays
    cloudDaysRef.current = cloudDays
    cloudDeletedDaysRef.current = cloudDeletedDays
    syncModeRef.current = syncMode
    syncStatusRef.current = syncStatus
  }, [cloudDays, localDays, syncMode, syncStatus])

  useEffect(() => {
    if (!initialized || !firebaseDb || !user || !user.emailVerified) {
      setDeletionState(null)
      setCloudDeletionInProgress(false)
      return
    }

    return listenToAccountDeletion(
      firebaseDb,
      user.uid,
      (state) => {
        setDeletionState(state)
        setCloudDeletionInProgress(state?.status === 'deleting')
      },
      (error) => setSyncStatus('error', error.message || 'Impossible de vérifier l’état de suppression du compte.'),
    )
  }, [authRevision, initialized, setCloudDeletionInProgress, setSyncStatus, user])

  function isOfflineFailure(error: unknown) {
    const code = (error as { code?: string })?.code
    return !navigator.onLine || code === 'unavailable' || code === 'deadline-exceeded'
  }

  function syncFailureMessage(error: unknown) {
    const code = (error as { code?: string })?.code
    if (isOfflineFailure(error)) {
      return 'Connexion interrompue. La modification reste en attente et sera reprise au retour du réseau.'
    }
    if (code === 'permission-denied') {
      return 'Firebase a refusé cette modification. Elle n’est pas synchronisée. Vérifiez votre compte et les règles de sécurité.'
    }
    return 'La synchronisation a échoué. La modification n’a pas été confirmée par Firebase.'
  }

  useEffect(() => {
    if (!initialized) return

    if (!firebaseDb || !user || !user.emailVerified || !profileReady) {
      unsubscribeRef.current?.()
      unsubscribeRef.current = null
      firstSnapshotRef.current = false
      lastSyncedRef.current = new Map()
      remoteDaysRef.current = []
      pendingWritesRef.current.clear()
      blockedIdsRef.current.clear()
      failedIdsRef.current.clear()
      offlineFailedIdsRef.current.clear()
      writingIdsRef.current.clear()
      setMigration(null)
      setConflicts([])
      if (activeUserId || syncMode === 'cloud') clearCloudSession()
      return
    }

    if (cloudDeletionInProgress) {
      unsubscribeRef.current?.()
      unsubscribeRef.current = null
      pendingWritesRef.current.clear()
      blockedIdsRef.current.clear()
      setConflicts([])
      setSyncStatus('error', 'Suppression du compte en cours. Les nouvelles modifications sont bloquées.')
      return
    }

    if (unsubscribeRef.current) return

    firstSnapshotRef.current = false
    setSyncStatus('syncing')

    unsubscribeRef.current = listenToProductionDays(
      firebaseDb,
      user.uid,
      (snapshot) => {
        const remoteRecords = mapRecords(snapshot)

        if (!firstSnapshotRef.current) {
          firstSnapshotRef.current = true
          lastSyncedRef.current = remoteRecords
          remoteDaysRef.current = snapshot.days
          const initialConflicts = findSyncConflicts(localDaysRef.current, snapshot.days)

          if (localDaysRef.current.length > 0) {
            setCloudMode(user.uid, snapshot.days)
            if (!readMigrationState()[user.uid]) {
              setMigration({ localDays: localDaysRef.current, remoteDays: snapshot.days, conflicts: initialConflicts })
            } else {
              setSyncStatus(snapshot.hasPendingWrites ? 'pending' : snapshot.fromCache ? 'offline' : 'synced')
            }
            return
          }

          setCloudMode(user.uid, snapshot.days)
          setSyncStatus(snapshot.hasPendingWrites ? 'pending' : snapshot.fromCache ? 'offline' : 'synced')
          return
        }

        if (syncModeRef.current !== 'cloud') return

        const nextConflicts: SyncConflict[] = []

        pendingWritesRef.current.forEach((pendingWrite, id) => {
          const remoteRecord = remoteRecords.get(id)
          if (!remoteRecord || !pendingWrite.attempted || remoteRecord.hasPendingWrites) return

          const confirmed = pendingWrite.deleted
            ? remoteRecord.deletedAt !== null && remoteRecord.revision > pendingWrite.baseRevision
            : remoteRecord.deletedAt === null &&
              remoteRecord.revision > pendingWrite.baseRevision &&
              dayContentEqual(remoteRecord.day, pendingWrite.day)

          if (confirmed) {
            pendingWritesRef.current.delete(id)
            failedIdsRef.current.delete(id)
            offlineFailedIdsRef.current.delete(id)
            return
          }

          blockedIdsRef.current.add(id)
          nextConflicts.push({
            id,
            local: pendingWrite.day,
            remote: remoteRecord.day,
            localDeleted: pendingWrite.deleted,
          })
        })

        lastSyncedRef.current = remoteRecords
        const protectedIds = new Set(pendingWritesRef.current.keys())
        const mergedDays = [
          ...snapshot.days.filter((day) => !protectedIds.has(day.id)),
          ...Array.from(pendingWritesRef.current.values())
            .filter((pendingWrite) => !pendingWrite.deleted)
            .map((pendingWrite) => pendingWrite.day),
        ]

        if (nextConflicts.length > 0) {
          nextConflicts.forEach((conflict) => blockedIdsRef.current.add(conflict.id))
          setConflicts(nextConflicts)
          setSyncStatus('error', 'Des modifications concurrentes nécessitent votre confirmation.')
          return
        }

        setCloudSnapshot(mergedDays, snapshot.deletedIds)
        if (failedIdsRef.current.size > 0) {
          setSyncStatus('error', 'La dernière modification a été refusée par Firebase. Les données confirmées ont été restaurées.')
        } else {
          setSyncStatus(snapshot.hasPendingWrites ? 'pending' : snapshot.fromCache ? 'offline' : 'synced')
        }
      },
      (error) => {
        setSyncStatus(
          navigator.onLine ? 'error' : 'offline',
          error.message || 'La synchronisation est momentanément indisponible.',
        )
      },
    )

    return () => {
      unsubscribeRef.current?.()
      unsubscribeRef.current = null
    }
  }, [activeUserId, authRevision, clearCloudSession, cloudDeletionInProgress, initialized, profileReady, setCloudMode, setCloudSnapshot, setSyncStatus, syncMode, user])

  useEffect(() => {
    if (!firebaseDb || !user || !user.emailVerified || syncMode !== 'cloud' || activeUserId !== user.uid || cloudDeletionInProgress) return
    const db = firebaseDb

    const changedDays = cloudDays.filter((day) => {
      if (blockedIdsRef.current.has(day.id) || failedIdsRef.current.has(day.id) || writingIdsRef.current.has(day.id)) return false
      const previous = lastSyncedRef.current.get(day.id)
      return !previous || previous.deletedAt !== null || !dayContentEqual(previous.day, day)
    })
    const changedDeletes = cloudDeletedDays.filter((day) => {
      if (
        blockedIdsRef.current.has(day.id) ||
        failedIdsRef.current.has(day.id) ||
        writingIdsRef.current.has(day.id)
      ) return false
      return lastSyncedRef.current.get(day.id)?.deletedAt === null
    })

    if (changedDays.length === 0 && changedDeletes.length === 0) return

    const batchIds = [...changedDays, ...changedDeletes].map((day) => day.id)
    changedDays.forEach((day) => {
      pendingWritesRef.current.set(day.id, {
        day,
        baseRevision: lastSyncedRef.current.get(day.id)?.revision ?? 0,
        deleted: false,
        attempted: false,
      })
    })
    changedDeletes.forEach((day) => {
      pendingWritesRef.current.set(day.id, {
        day,
        baseRevision: lastSyncedRef.current.get(day.id)?.revision ?? 0,
        deleted: true,
        attempted: false,
      })
    })
    batchIds.forEach((id) => writingIdsRef.current.add(id))
    setSyncStatus('pending')
    writeQueueRef.current = writeQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        for (const day of changedDays) {
          const previous = lastSyncedRef.current.get(day.id)
          const revision = (previous?.revision ?? 0) + 1
          const pendingWrite = pendingWritesRef.current.get(day.id)
          if (pendingWrite) pendingWrite.attempted = true
          const writtenDay = await writeProductionDay(
            db,
            user.uid,
            day,
            revision,
            null,
            previous?.day.updatedAt,
          )
          lastSyncedRef.current.set(day.id, {
            day: { ...day, updatedAt: writtenDay.updatedAt },
            revision,
            deletedAt: null,
          })
          pendingWritesRef.current.delete(day.id)
          failedIdsRef.current.delete(day.id)
          offlineFailedIdsRef.current.delete(day.id)
        }

        for (const day of changedDeletes) {
          const previous = lastSyncedRef.current.get(day.id)
          const previousRevision = previous?.revision ?? 0
          const pendingWrite = pendingWritesRef.current.get(day.id)
          if (pendingWrite) pendingWrite.attempted = true
          const tombstone = await writeTombstone(db, user.uid, previous?.day ?? day, previousRevision)
          lastSyncedRef.current.set(day.id, {
            day: tombstone,
            revision: tombstone.revision,
            deletedAt: tombstone.deletedAt,
          })
          pendingWritesRef.current.delete(day.id)
          markCloudDeleted(day.id)
          failedIdsRef.current.delete(day.id)
          offlineFailedIdsRef.current.delete(day.id)
        }

        setSyncStatus('synced')
      })
      .catch((error: unknown) => {
        const offline = isOfflineFailure(error)
        batchIds.forEach((id) => {
          if (offline) offlineFailedIdsRef.current.add(id)
          else failedIdsRef.current.add(id)
        })
        setSyncStatus(offline ? 'offline' : 'error', syncFailureMessage(error))
      })
      .finally(() => {
        batchIds.forEach((id) => writingIdsRef.current.delete(id))
        setRetryEpoch((epoch) => epoch + 1)
      })
  }, [activeUserId, cloudDays, cloudDeletedDays, cloudDeletionInProgress, markCloudDeleted, retryEpoch, setSyncStatus, syncMode, user])

  useEffect(() => {
    const onOnline = () => {
      if (syncModeRef.current !== 'cloud') return
      offlineFailedIdsRef.current.clear()
      setSyncStatus('syncing')
      setRetryEpoch((epoch) => epoch + 1)
    }
    const onOffline = () => {
      if (syncModeRef.current === 'cloud') setSyncStatus('offline')
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [setSyncStatus])

  async function completeMigration(choice: 'import' | 'remote' | 'later') {
    if (!migration || !user) return

    if (choice === 'later') {
      writeMigrationState(user.uid, 'later')
      setMigration(null)
      setSyncStatus('synced')
      return
    }

    createLocalBackup(migration.localDays)
    writeMigrationState(user.uid, choice === 'import' ? 'imported' : 'remote')
    const mergedDays = mergeMigrationDays(migration.localDays, migration.remoteDays, choice)
    const hasCloudChanges = choice === 'import' && mergedDays.some((day) => {
      const remote = lastSyncedRef.current.get(day.id)
      return !remote || remote.deletedAt !== null || !dayContentEqual(remote.day, day)
    })
    setCloudMode(user.uid, mergedDays)
    setMigration(null)
    setSyncStatus(hasCloudChanges ? 'pending' : 'synced')
  }

  function reopenMigration() {
    if (!user || localDaysRef.current.length === 0) return
    setMigration({
      localDays: localDaysRef.current,
      remoteDays: remoteDaysRef.current,
      conflicts: findSyncConflicts(localDaysRef.current, remoteDaysRef.current),
    })
  }

  function resolveConflicts(choice: 'local' | 'remote') {
    if (conflicts.length === 0) return

    const conflictIds = new Set(conflicts.map((conflict) => conflict.id))
    if (choice === 'remote') {
      const remoteById = new Map(conflicts.map((conflict) => [conflict.id, conflict.remote]))
      conflicts.forEach((conflict) => {
        pendingWritesRef.current.delete(conflict.id)
        failedIdsRef.current.delete(conflict.id)
        offlineFailedIdsRef.current.delete(conflict.id)
        blockedIdsRef.current.delete(conflict.id)
        markCloudDeleted(conflict.id)
      })
      replaceCloudDays([
        ...cloudDays.filter((day) => !conflictIds.has(day.id)),
        ...Array.from(remoteById.values()),
      ])
    } else {
      conflicts.forEach((conflict) => {
        pendingWritesRef.current.set(conflict.id, {
          day: conflict.local,
          baseRevision: lastSyncedRef.current.get(conflict.id)?.revision ?? 0,
          deleted: conflict.localDeleted === true,
          attempted: false,
        })
        failedIdsRef.current.delete(conflict.id)
        offlineFailedIdsRef.current.delete(conflict.id)
        blockedIdsRef.current.delete(conflict.id)
      })
      replaceCloudDays([
        ...cloudDays.filter((day) => !conflictIds.has(day.id)),
        ...conflicts.filter((conflict) => !conflict.localDeleted).map((conflict) => conflict.local),
      ])
    }
    setConflicts([])
    setSyncStatus(choice === 'remote' ? 'synced' : 'pending')
    setRetryEpoch((epoch) => epoch + 1)
  }

  async function prepareForLogout(forceClearOnFailure = false) {
    if (!firebaseDb) {
      clearCloudSession()
      return true
    }

    const hasPendingCloudChanges =
      cloudDeletedDaysRef.current.length > 0 ||
      pendingWritesRef.current.size > 0 ||
      failedIdsRef.current.size > 0 ||
      offlineFailedIdsRef.current.size > 0 ||
      writingIdsRef.current.size > 0 ||
      conflicts.length > 0

    if (syncModeRef.current === 'cloud' && hasPendingCloudChanges && (!navigator.onLine || syncStatusRef.current === 'error')) {
      setSyncStatus(
        'error',
        'Impossible de fermer la session : une modification cloud n’est pas confirmée par Firebase.',
      )
      return false
    }

    try {
      await Promise.race([
        writeQueueRef.current,
        new Promise((_, reject) => setTimeout(() => reject(new Error('La synchronisation prend trop de temps.')), 8000)),
      ])
      const stillUnconfirmed =
        pendingWritesRef.current.size > 0 ||
        failedIdsRef.current.size > 0 ||
        offlineFailedIdsRef.current.size > 0 ||
        writingIdsRef.current.size > 0 ||
        conflicts.length > 0 ||
        cloudDeletedDaysRef.current.length > 0
      if (stillUnconfirmed) {
        setSyncStatus(
          'error',
          'Impossible de fermer la session : une modification cloud n’est pas confirmée par Firebase.',
        )
        return false
      }
      unsubscribeRef.current?.()
      unsubscribeRef.current = null
      await prepareFirestoreLogout(firebaseDb)
      clearCloudSession()
      return true
    } catch (error) {
      if (forceClearOnFailure) clearCloudSession()
      setSyncStatus('error', error instanceof Error ? error.message : 'Impossible de fermer la session cloud en sécurité.')
      return false
    }
  }

  return {
    migration,
    migrationLoading: false,
    deletionState,
    conflicts,
    completeMigration,
    reopenMigration,
    resolveConflicts,
    prepareForLogout,
  }
}
