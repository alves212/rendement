import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, it } from 'vitest'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, setDoc, Timestamp } from 'firebase/firestore'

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
})
