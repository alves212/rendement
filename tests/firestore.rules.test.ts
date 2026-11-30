import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, setDoc, Timestamp } from 'firebase/firestore'
import { reserveOperatorVisa, retireOperatorIdentity } from '../src/services/operatorProfileService'

let testEnv: RulesTestEnvironment

const validDay = (id: string) => ({
  id,
  date: '2026-11-28',
  production: 100,
  rebus: 10,
  rebusR7R8: 2,
  description: 'Test',
  createdAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
  updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
  revision: 1,
  deletedAt: null,
})

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'rendement-rules-test',
    firestore: {
      rules: fs.readFileSync(path.resolve('firestore.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  })
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'settings/ranking'), {
      enabled: true,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
    })
  })
})

afterAll(async () => {
  await testEnv?.cleanup()
})

describe('Firestore isolation and validation rules', () => {
  it('allows a verified user to access only a valid own document', async () => {
    const db = testEnv.authenticatedContext('user-a', { email_verified: true }).firestore()
    const dayRef = doc(db, 'users/user-a/productionDays/day-1')
    await assertSucceeds(setDoc(dayRef, validDay('day-1')))
    await assertSucceeds(getDoc(dayRef))
  })

  it('rejects anonymous, unverified and cross-user access', async () => {
    const ownRef = doc(testEnv.unauthenticatedContext().firestore(), 'users/user-a/productionDays/day-2')
    await assertFails(getDoc(ownRef))
    await assertFails(setDoc(ownRef, validDay('day-2')))

    const unverified = testEnv.authenticatedContext('user-a', { email_verified: false }).firestore()
    await assertFails(getDoc(doc(unverified, 'users/user-a/productionDays/day-1')))

    const otherUser = testEnv.authenticatedContext('user-b', { email_verified: true }).firestore()
    await assertFails(getDoc(doc(otherUser, 'users/user-a/productionDays/day-1')))
    await assertFails(setDoc(doc(otherUser, 'users/user-a/productionDays/day-3'), validDay('day-3')))
    await assertFails(deleteDoc(doc(otherUser, 'users/user-a/productionDays/day-1')))
  })

  it('allows owner revision updates and account cleanup deletes', async () => {
    const db = testEnv.authenticatedContext('user-a', { email_verified: true }).firestore()
    const dayRef = doc(db, 'users/user-a/productionDays/cleanup')
    await assertSucceeds(setDoc(dayRef, validDay('cleanup')))
    await assertSucceeds(setDoc(dayRef, {
      ...validDay('cleanup'),
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:01:00.000Z')),
      revision: 2,
      production: 110,
    }))
    await assertSucceeds(deleteDoc(dayRef))
  })

  it('rejects invalid totals, numeric fields, descriptions and unexpected fields', async () => {
    const db = testEnv.authenticatedContext('user-a', { email_verified: true }).firestore()
    await assertFails(setDoc(doc(db, 'users/user-a/productionDays/invalid-total'), { ...validDay('invalid-total'), rebusR7R8: 100 }))
    await assertFails(setDoc(doc(db, 'users/user-a/productionDays/invalid-production'), { ...validDay('invalid-production'), production: 0 }))
    await assertFails(setDoc(doc(db, 'users/user-a/productionDays/invalid-rebus'), { ...validDay('invalid-rebus'), rebus: -1 }))
    await assertFails(setDoc(doc(db, 'users/user-a/productionDays/invalid-r7r8'), { ...validDay('invalid-r7r8'), rebusR7R8: 1.5 }))
    await assertFails(setDoc(doc(db, 'users/user-a/productionDays/invalid-description'), { ...validDay('invalid-description'), description: 'a'.repeat(151) }))
    await assertFails(setDoc(doc(db, 'users/user-a/productionDays/invalid-date'), { ...validDay('invalid-date'), date: '2026-2-1' }))
    await assertFails(setDoc(doc(db, 'users/user-a/productionDays/unexpected'), { ...validDay('unexpected'), extra: true }))
    await assertFails(setDoc(doc(db, 'users/user-a/productionDays/wrong-id'), { ...validDay('other-id') }))
  })

  it('rejects arbitrary revisions and tombstone resurrection', async () => {
    const db = testEnv.authenticatedContext('user-a', { email_verified: true }).firestore()
    const dayRef = doc(db, 'users/user-a/productionDays/revision')
    await assertSucceeds(setDoc(dayRef, validDay('revision')))
    await assertFails(setDoc(dayRef, {
      ...validDay('revision'),
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:01:00.000Z')),
      revision: 3,
    }))

    const deletedAt = Timestamp.fromDate(new Date('2026-11-28T00:01:00.000Z'))
    await assertSucceeds(setDoc(dayRef, {
      ...validDay('revision'),
      updatedAt: deletedAt,
      deletedAt,
      revision: 2,
    }))
    await assertFails(setDoc(dayRef, {
      ...validDay('revision'),
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:02:00.000Z')),
      revision: 3,
      deletedAt: null,
    }))
  })

  it('accepts a valid tombstone and rejects stale or post-delete edits', async () => {
    const db = testEnv.authenticatedContext('user-a', { email_verified: true }).firestore()
    const dayRef = doc(db, 'users/user-a/productionDays/tombstone-contract')
    const deletedAt = Timestamp.fromDate(new Date('2026-11-28T00:01:00.000Z'))

    await assertSucceeds(setDoc(dayRef, validDay('tombstone-contract')))
    await assertSucceeds(setDoc(dayRef, {
      ...validDay('tombstone-contract'),
      updatedAt: deletedAt,
      deletedAt,
      revision: 2,
    }))

    await assertFails(setDoc(dayRef, {
      ...validDay('tombstone-contract'),
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:02:00.000Z')),
      deletedAt: Timestamp.fromDate(new Date('2026-11-28T00:02:00.000Z')),
      revision: 2,
    }))

    await assertFails(setDoc(dayRef, {
      ...validDay('tombstone-contract'),
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:03:00.000Z')),
      deletedAt,
      revision: 3,
    }))
  })

  it('rejects a concurrent tombstone with a stale revision', async () => {
    const db = testEnv.authenticatedContext('user-a', { email_verified: true }).firestore()
    const dayRef = doc(db, 'users/user-a/productionDays/concurrent-tombstone')
    const firstDeletedAt = Timestamp.fromDate(new Date('2026-11-28T00:01:00.000Z'))
    const secondDeletedAt = Timestamp.fromDate(new Date('2026-11-28T00:02:00.000Z'))

    await assertSucceeds(setDoc(dayRef, validDay('concurrent-tombstone')))
    await assertSucceeds(setDoc(dayRef, {
      ...validDay('concurrent-tombstone'),
      updatedAt: firstDeletedAt,
      deletedAt: firstDeletedAt,
      revision: 2,
    }))
    await assertFails(setDoc(dayRef, {
      ...validDay('concurrent-tombstone'),
      updatedAt: secondDeletedAt,
      deletedAt: secondDeletedAt,
      revision: 2,
    }))
  })

  it('blocks new production writes while account deletion is in progress', async () => {
    const db = testEnv.authenticatedContext('user-deleting', { email_verified: true }).firestore()
    const deletionRef = doc(db, 'users/user-deleting/accountState/deletion')
    const firstTimestamp = Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z'))
    const secondTimestamp = Timestamp.fromDate(new Date('2026-11-28T00:00:01.000Z'))

    await assertSucceeds(setDoc(deletionRef, {
      status: 'deleting',
      requestedAt: firstTimestamp,
      updatedAt: firstTimestamp,
      totalCount: 1,
      deletedCount: 0,
    }))
    await assertSucceeds(setDoc(deletionRef, {
      status: 'deleting',
      requestedAt: firstTimestamp,
      updatedAt: secondTimestamp,
      totalCount: 1,
      deletedCount: 0,
    }))

    await assertFails(setDoc(doc(db, 'users/user-deleting/productionDays/new-day'), validDay('new-day')))
    await assertFails(setDoc(doc(db, 'users/user-deleting/productionDays/existing-day'), validDay('existing-day')))

    const otherUser = testEnv.authenticatedContext('user-other', { email_verified: true }).firestore()
    await assertFails(getDoc(doc(otherUser, 'users/user-deleting/accountState/deletion')))
  })

  it('reserves a VISA and profile atomically without exposing it to another user', async () => {
    const owner = testEnv.authenticatedContext('visa-owner', { email_verified: true }).firestore()
    const profile = await reserveOperatorVisa(owner, 'visa-owner', 'daa')

    expect(profile.visa).toBe('DAA')
    await assertSucceeds(getDoc(doc(owner, 'users/visa-owner/profile/identity')))
    await assertSucceeds(getDoc(doc(owner, 'visas/DAA')))

    const other = testEnv.authenticatedContext('visa-other', { email_verified: true }).firestore()
    await assertFails(getDoc(doc(other, 'visas/DAA')))
    await expect(reserveOperatorVisa(other, 'visa-other', 'DAA')).rejects.toThrow('Ce visa est déjà utilisé.')
  })

  it('rejects invalid, unverified and immutable VISA identities', async () => {
    const owner = testEnv.authenticatedContext('visa-invalid', { email_verified: true }).firestore()
    const reservation = doc(owner, 'visas/123')
    const profile = doc(owner, 'users/visa-invalid/profile/identity')

    await assertFails(setDoc(reservation, {
      uid: 'visa-invalid',
      visa: '123',
      status: 'active',
      createdAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
      retiredAt: null,
    }))
    await assertFails(setDoc(profile, {
      visa: 'éAA',
      createdAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
    }))

    const unverified = testEnv.authenticatedContext('visa-unverified', { email_verified: false }).firestore()
    await assertFails(setDoc(doc(unverified, 'visas/BBB'), {
      uid: 'visa-unverified',
      visa: 'BBB',
      status: 'active',
      createdAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
      retiredAt: null,
    }))

    const validOwner = testEnv.authenticatedContext('visa-immutable', { email_verified: true }).firestore()
    await reserveOperatorVisa(validOwner, 'visa-immutable', 'XYZ')
    await assertFails(setDoc(doc(validOwner, 'users/visa-immutable/profile/identity'), {
      visa: 'ABC',
      createdAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
    }))

    await assertFails(setDoc(doc(validOwner, 'visas/QWE'), {
      uid: 'visa-immutable',
      visa: 'QWE',
      status: 'active',
      createdAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
      retiredAt: null,
    }))
  })

  it('allows only one winner when two verified users reserve the same VISA concurrently', async () => {
    const first = testEnv.authenticatedContext('visa-race-a', { email_verified: true }).firestore()
    const second = testEnv.authenticatedContext('visa-race-b', { email_verified: true }).firestore()
    const results = await Promise.allSettled([
      reserveOperatorVisa(first, 'visa-race-a', 'RAC'),
      reserveOperatorVisa(second, 'visa-race-b', 'RAC'),
    ])

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1)
  })

  it('retires the VISA reservation during account deletion and prevents reuse', async () => {
    const owner = testEnv.authenticatedContext('visa-retired', { email_verified: true }).firestore()
    const profile = await reserveOperatorVisa(owner, 'visa-retired', 'RET')
    const firstTimestamp = Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z'))
    await assertSucceeds(setDoc(doc(owner, 'users/visa-retired/accountState/deletion'), {
      status: 'deleting',
      requestedAt: firstTimestamp,
      updatedAt: firstTimestamp,
      totalCount: 0,
      deletedCount: 0,
    }))

    await retireOperatorIdentity(owner, 'visa-retired')
    await assertSucceeds(getDoc(doc(owner, 'users/visa-retired/profile/identity')))
    expect((await getDoc(doc(owner, 'users/visa-retired/profile/identity'))).exists()).toBe(false)
    await expect(reserveOperatorVisa(testEnv.authenticatedContext('visa-reuse', { email_verified: true }).firestore(), 'visa-reuse', profile.visa))
      .rejects.toThrow('Ce visa est déjà utilisé.')
  })

  it('allows verified profile owners to publish one private-minimal ranking entry', async () => {
    const owner = testEnv.authenticatedContext('ranking-owner', { email_verified: true }).firestore()
    await reserveOperatorVisa(owner, 'ranking-owner', 'TOP')
    const rankingRef = doc(owner, 'rankings/2026-11/entries/TOP')

    await assertSucceeds(setDoc(rankingRef, {
      visa: 'TOP',
      rendementOfficiel: 91.66666666666667,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
    }))
    await assertSucceeds(getDoc(rankingRef))

    const other = testEnv.authenticatedContext('ranking-other', { email_verified: true }).firestore()
    await reserveOperatorVisa(other, 'ranking-other', 'OTH')
    await assertSucceeds(getDoc(doc(other, 'rankings/2026-11/entries/TOP')))
  })

  it('blocks anonymous, unverified, cross-owner and invalid ranking writes', async () => {
    const owner = testEnv.authenticatedContext('ranking-secure-owner', { email_verified: true }).firestore()
    await reserveOperatorVisa(owner, 'ranking-secure-owner', 'SEC')
    const rankingRef = doc(owner, 'rankings/2026-11/entries/SEC')
    const validEntry = {
      visa: 'SEC',
      rendementOfficiel: 90,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
    }
    await assertSucceeds(setDoc(rankingRef, validEntry))

    await assertFails(setDoc(
      doc(testEnv.unauthenticatedContext().firestore(), 'rankings/2026-11/entries/SEC'),
      validEntry,
    ))

    const unverified = testEnv.authenticatedContext('ranking-unverified', { email_verified: false }).firestore()
    await assertFails(getDoc(doc(unverified, 'rankings/2026-11/entries/SEC')))

    const other = testEnv.authenticatedContext('ranking-secure-other', { email_verified: true }).firestore()
    await reserveOperatorVisa(other, 'ranking-secure-other', 'TWO')
    await assertFails(setDoc(doc(other, 'rankings/2026-11/entries/SEC'), validEntry))
    await assertFails(setDoc(doc(owner, 'rankings/2026-11/entries/SEC'), { ...validEntry, rendementOfficiel: 100.1 }))
    await assertFails(setDoc(doc(owner, 'rankings/2026-11/entries/SEC'), { ...validEntry, extra: 'private' }))
  })

  it('allows account deletion to remove every ranking entry for the confirmed VISA', async () => {
    const owner = testEnv.authenticatedContext('ranking-delete', { email_verified: true }).firestore()
    await reserveOperatorVisa(owner, 'ranking-delete', 'DEL')
    const entry = {
      visa: 'DEL',
      rendementOfficiel: 88,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
    }
    await assertSucceeds(setDoc(doc(owner, 'rankings/2026-10/entries/DEL'), entry))
    await assertSucceeds(setDoc(doc(owner, 'rankings/2026-11/entries/DEL'), entry))
    await assertSucceeds(setDoc(doc(owner, 'users/ranking-delete/accountState/deletion'), {
      status: 'deleting',
      requestedAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:00:01.000Z')),
      totalCount: 0,
      deletedCount: 0,
    }))

    const { deleteOperatorRankingEntriesForMonths } = await import('../src/services/monthlyRankingService')
    await deleteOperatorRankingEntriesForMonths(owner, 'DEL', ['2026-10', '2026-11'])
    expect((await getDoc(doc(owner, 'rankings/2026-10/entries/DEL'))).exists()).toBe(false)
    expect((await getDoc(doc(owner, 'rankings/2026-11/entries/DEL'))).exists()).toBe(false)
  })

  it('allows only the configured DAA UID to change ranking visibility', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore()
      await setDoc(doc(db, 'settings/administration'), {
        adminUid: 'visa-owner',
        adminVisa: 'DAA',
      })
      await setDoc(doc(db, 'settings/ranking'), {
        enabled: true,
        updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
      })
    })

    const admin = testEnv.authenticatedContext('visa-owner', { email_verified: true }).firestore()
    await assertSucceeds(getDoc(doc(admin, 'settings/administration')))
    await assertSucceeds(setDoc(doc(admin, 'settings/ranking'), {
      enabled: false,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:01:00.000Z')),
    }))

    const other = testEnv.authenticatedContext('ranking-settings-other', { email_verified: true }).firestore()
    await reserveOperatorVisa(other, 'ranking-settings-other', 'SET')
    await assertSucceeds(getDoc(doc(other, 'settings/ranking')))
    await assertFails(setDoc(doc(other, 'settings/ranking'), {
      enabled: true,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:02:00.000Z')),
    }))
    await assertFails(setDoc(doc(other, 'settings/administration'), {
      adminUid: 'ranking-settings-other',
      adminVisa: 'DAA',
    }))
  })

  it('blocks ranking reads while hidden but keeps entry writes and history intact', async () => {
    const admin = testEnv.authenticatedContext('visa-owner', { email_verified: true }).firestore()
    const entry = doc(admin, 'rankings/2026-11/entries/DAA')
    await assertSucceeds(setDoc(entry, {
      visa: 'DAA',
      rendementOfficiel: 92,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:03:00.000Z')),
    }))
    await assertSucceeds(getDoc(entry))
    const other = testEnv.authenticatedContext('ranking-settings-other', { email_verified: true }).firestore()
    await assertFails(getDoc(doc(other, 'rankings/2026-11/entries/DAA')))
    await assertSucceeds(setDoc(doc(admin, 'rankings/2025-12/entries/DAA'), {
      visa: 'DAA',
      rendementOfficiel: 88,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:04:00.000Z')),
    }))

    await assertFails(setDoc(doc(admin, 'rankings/2026-11/entries/SET'), {
      visa: 'SET',
      rendementOfficiel: 88,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:04:00.000Z')),
    }))

    await assertSucceeds(setDoc(doc(admin, 'settings/ranking'), {
      enabled: true,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:05:00.000Z')),
    }))
    await assertSucceeds(getDoc(entry))
  })

  it('protects the global appearance intensity and validates its increments', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await deleteDoc(doc(context.firestore(), 'settings/appearance'))
    })

    const admin = testEnv.authenticatedContext('visa-owner', { email_verified: true }).firestore()
    const initial = {
      glowIntensity: 85,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:06:00.000Z')),
    }
    await assertSucceeds(setDoc(doc(admin, 'settings/appearance'), initial))
    await assertSucceeds(getDoc(doc(admin, 'settings/appearance')))

    const other = testEnv.authenticatedContext('ranking-settings-other', { email_verified: true }).firestore()
    await assertSucceeds(getDoc(doc(other, 'settings/appearance')))
    await assertFails(setDoc(doc(other, 'settings/appearance'), {
      ...initial,
      glowIntensity: 100,
    }))

    await assertFails(setDoc(doc(admin, 'settings/appearance'), {
      ...initial,
      glowIntensity: 83,
    }))
    await assertFails(setDoc(doc(admin, 'settings/appearance'), {
      ...initial,
      glowIntensity: 105,
    }))
    await assertFails(setDoc(doc(admin, 'settings/appearance'), {
      ...initial,
      glowIntensity: 85,
      extra: true,
    }))
    await assertFails(deleteDoc(doc(admin, 'settings/appearance')))
    await assertSucceeds(setDoc(doc(admin, 'settings/appearance'), {
      ...initial,
      glowIntensity: 100,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:07:00.000Z')),
    }))
  })

  it('protects the global game availability and keeps it independent from player data', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await deleteDoc(doc(context.firestore(), 'settings/game'))
    })

    const admin = testEnv.authenticatedContext('visa-owner', { email_verified: true }).firestore()
    const initial = {
      enabled: false,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:08:00.000Z')),
    }
    await assertSucceeds(setDoc(doc(admin, 'settings/game'), initial))
    await assertSucceeds(getDoc(doc(admin, 'settings/game')))

    const other = testEnv.authenticatedContext('ranking-settings-other', { email_verified: true }).firestore()
    await assertSucceeds(getDoc(doc(other, 'settings/game')))
    await assertFails(setDoc(doc(other, 'settings/game'), { ...initial, enabled: true }))
    await assertFails(setDoc(doc(admin, 'settings/game'), { ...initial, enabled: 'true' }))
    await assertFails(setDoc(doc(admin, 'settings/game'), { ...initial, extra: true }))
    await assertFails(deleteDoc(doc(admin, 'settings/game')))

    const unverified = testEnv.authenticatedContext('game-unverified', { email_verified: false }).firestore()
    await assertFails(getDoc(doc(unverified, 'settings/game')))
    await assertFails(getDoc(doc(testEnv.unauthenticatedContext().firestore(), 'settings/game')))
    await assertSucceeds(setDoc(doc(admin, 'settings/game'), {
      enabled: true,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:09:00.000Z')),
    }))
  })
})
