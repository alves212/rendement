import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  formatTrempageScore,
  getTrempageRecord,
  saveTrempageRecord,
  TREMPAGE_RECORD_FORMAT_VERSION,
  TREMPAGE_RECORD_KEY,
} from './trempageStorage'

const records = new Map<string, string>()
const localStorageMock = {
  getItem: (key: string) => records.get(key) ?? null,
  setItem: (key: string, value: string) => records.set(key, value),
}

beforeEach(() => {
  records.clear()
  vi.stubGlobal('window', { localStorage: localStorageMock })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Trempage Challenge local record', () => {
  it('formats percentage scores in French with one truncated decimal', () => {
    expect(formatTrempageScore(0)).toBe('0,0 %')
    expect(formatTrempageScore(42.59)).toBe('42,5 %')
    expect(formatTrempageScore(95.25)).toBe('95,2 %')
    expect(formatTrempageScore(100)).toBe('100,0 %')
    expect(formatTrempageScore(140)).toBe('100,0 %')
  })

  it('keeps a dedicated versioned key', () => {
    expect(TREMPAGE_RECORD_KEY).toBe('rendement-trempage-challenge-v1')
    expect(TREMPAGE_RECORD_KEY).not.toBe('rendement-production-v1')
    expect(TREMPAGE_RECORD_FORMAT_VERSION).toBe(3)
  })

  it.each([
    [200, 89],
    [400, 94],
    [600, 100],
    [800, 100],
    [1000, 100],
  ])('migrates legacy record %s to %s percent', (legacyScore, expected) => {
    records.set(TREMPAGE_RECORD_KEY, String(legacyScore))

    expect(getTrempageRecord()).toBe(expected)
    expect(JSON.parse(records.get(TREMPAGE_RECORD_KEY) ?? '')).toEqual({
      version: TREMPAGE_RECORD_FORMAT_VERSION,
      record: expected,
    })
  })

  it.each([
    [85, 89],
    [89, 94],
    [91, 100],
    [96.5, 100],
  ])('migrates version 2 record %s to %s percent', (legacyRecord, expected) => {
    records.set(TREMPAGE_RECORD_KEY, JSON.stringify({ version: 2, record: legacyRecord }))

    expect(getTrempageRecord()).toBe(expected)
    expect(JSON.parse(records.get(TREMPAGE_RECORD_KEY) ?? '')).toEqual({
      version: TREMPAGE_RECORD_FORMAT_VERSION,
      record: expected,
    })
  })

  it('does not migrate a percentage record twice', () => {
    saveTrempageRecord(98.25)
    const stored = records.get(TREMPAGE_RECORD_KEY)

    expect(getTrempageRecord()).toBe(98.25)
    expect(records.get(TREMPAGE_RECORD_KEY)).toBe(stored)
  })

  it('keeps records isolated by authenticated UID', () => {
    saveTrempageRecord(85, 'uid-a')
    saveTrempageRecord(94, 'uid-b')

    expect(getTrempageRecord('uid-a')).toBe(85)
    expect(getTrempageRecord('uid-b')).toBe(94)
    expect(getTrempageRecord('uid-c')).toBe(0)
  })
})
