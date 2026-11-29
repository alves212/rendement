import { describe, expect, it } from 'vitest'
import { toCloudDocument } from './productionSyncService'
import { findSyncConflicts, mergeMigrationDays } from './syncPolicy'

const localDay = {
  id: 'same-id',
  date: '2026-11-28',
  production: 100,
  rebus: 10,
  rebusR7R8: 2,
  description: 'Local',
  createdAt: '2026-11-28T00:00:00.000Z',
  updatedAt: '2026-11-28T00:00:00.000Z',
}

const remoteDay = { ...localDay, description: 'Cloud' }

describe('sync migration policy', () => {
  it('detects same-ID conflicts without treating new records as conflicts', () => {
    expect(findSyncConflicts([localDay], [remoteDay])).toHaveLength(1)
    expect(findSyncConflicts([localDay], [])).toHaveLength(0)
  })

  it('keeps imports idempotent and never duplicates IDs', () => {
    const firstImport = mergeMigrationDays([localDay], [remoteDay], 'import')
    const repeatedImport = mergeMigrationDays(firstImport, [remoteDay], 'import')
    expect(firstImport).toHaveLength(1)
    expect(repeatedImport).toHaveLength(1)
    expect(repeatedImport[0].description).toBe('Local')
  })

  it('can explicitly preserve remote data and represent tombstones', () => {
    const remoteChoice = mergeMigrationDays([localDay], [remoteDay], 'remote')
    const tombstone = toCloudDocument(remoteDay, 4, '2026-11-29T00:00:00.000Z')
    expect(remoteChoice[0].description).toBe('Cloud')
    expect(tombstone.deletedAt).toBe('2026-11-29T00:00:00.000Z')
  })

  it('keeps repeated imports idempotent when cloud content already matches', () => {
    const merged = mergeMigrationDays([localDay], [localDay], 'import')
    expect(merged).toHaveLength(1)
    expect(merged[0]).toEqual(localDay)
  })
})
