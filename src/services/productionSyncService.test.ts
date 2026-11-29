import { describe, expect, it } from 'vitest'
import {
  createTombstone,
  dayContentEqual,
  exportDaysAsJson,
  nextMonotonicIsoTimestamp,
  toCloudDocument,
} from './productionSyncService'

const day = {
  id: 'day-1',
  date: '2026-11-28',
  production: 100,
  rebus: 10,
  rebusR7R8: 2,
  description: 'Test',
  createdAt: '2026-11-28T00:00:00.000Z',
  updatedAt: '2026-11-28T00:00:00.000Z',
}

describe('production sync contracts', () => {
  it('compares only source fields and ignores timestamps', () => {
    expect(dayContentEqual(day, { ...day, updatedAt: '2026-11-29T00:00:00.000Z' })).toBe(true)
    expect(dayContentEqual(day, { ...day, description: 'Different' })).toBe(false)
  })

  it('creates a cloud document without derived scores', () => {
    const cloud = toCloudDocument(day, 3)
    expect(cloud).toMatchObject({ id: 'day-1', rebusR7R8: 2, revision: 3, deletedAt: null })
    expect(cloud).not.toHaveProperty('rendementOfficiel')
  })

  it('creates a monotonic tombstone with one higher revision', () => {
    const tombstone = createTombstone(day, 7, new Date('2026-11-27T00:00:00.000Z'))

    expect(tombstone.id).toBe(day.id)
    expect(tombstone.createdAt).toBe(day.createdAt)
    expect(tombstone.revision).toBe(8)
    expect(tombstone.updatedAt).toBe('2026-11-28T00:00:00.001Z')
    expect(tombstone.deletedAt).toBe(tombstone.updatedAt)
  })

  it('keeps tombstone timestamps consistent when the local clock is ahead', () => {
    const tombstone = createTombstone(day, 1, new Date('2026-12-01T00:00:00.000Z'))

    expect(Date.parse(tombstone.updatedAt)).toBeGreaterThan(Date.parse(day.updatedAt))
    expect(Date.parse(tombstone.deletedAt!)).toBeGreaterThanOrEqual(Date.parse(tombstone.updatedAt))
  })

  it('keeps a regular write strictly after the cloud timestamp', () => {
    expect(nextMonotonicIsoTimestamp('2026-12-01T00:00:00.000Z', new Date('2026-11-28T00:00:00.000Z')))
      .toBe('2026-12-01T00:00:00.001Z')
  })

  it('rejects invalid previous revisions before writing', () => {
    expect(() => createTombstone(day, -1)).toThrow()
    expect(() => createTombstone(day, 1.5)).toThrow()
  })

  it('exports recoverable JSON data', () => {
    const exported = JSON.parse(exportDaysAsJson([day]))
    expect(exported.app).toBe('rendement')
    expect(exported.days).toHaveLength(1)
    expect(exported.days[0].id).toBe('day-1')
  })
})
