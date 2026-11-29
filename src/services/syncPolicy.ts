import type { ProductionDay } from '../types/production'
import type { SyncConflict } from '../types/sync'
import { dayContentEqual } from './productionSyncService'

export function findSyncConflicts(localDays: ProductionDay[], remoteDays: ProductionDay[]) {
  const remoteById = new Map(remoteDays.map((day) => [day.id, day]))
  return localDays.reduce<SyncConflict[]>((conflicts, localDay) => {
    const remoteDay = remoteById.get(localDay.id)
    if (remoteDay && !dayContentEqual(localDay, remoteDay)) {
      conflicts.push({ id: localDay.id, local: localDay, remote: remoteDay })
    }
    return conflicts
  }, [])
}

export function mergeMigrationDays(
  localDays: ProductionDay[],
  remoteDays: ProductionDay[],
  choice: 'import' | 'remote',
) {
  const merged = new Map(remoteDays.map((day) => [day.id, day]))
  if (choice === 'import') {
    localDays.forEach((day) => merged.set(day.id, day))
  }
  return Array.from(merged.values())
}
