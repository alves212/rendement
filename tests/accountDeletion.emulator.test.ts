import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocFromServer, getDocsFromServer, Timestamp, writeBatch, setDoc, type Firestore } from 'firebase/firestore'
import { deleteAccountDocuments } from '../src/services/accountDeletionService'
import { reserveOperatorVisa } from '../src/services/operatorProfileService'

let testEnv: RulesTestEnvironment

function validDay(id: string, index: number) {
  return {
    id,
    date: `2026-11-${String((index % 28) + 1).padStart(2, '0')}`,
    production: 100,
    rebus: 10,
    rebusR7R8: 2,
    description: '',
    createdAt: Timestamp.fromDate(new Date('2026-11-01T00:00:00.000Z')),
    updatedAt: Timestamp.fromDate(new Date('2026-11-01T00:00:00.000Z')),
    revision: 1,
    deletedAt: null,
  }
}

async function seedDays(db: Firestore, userId: string, count: number) {
  for (let offset = 0; offset < count; offset += 450) {
    const batch = writeBatch(db)
    for (let index = offset; index < Math.min(offset + 450, count); index += 1) {
      batch.set(doc(db, 'users', userId, 'productionDays', `day-${index}`), validDay(`day-${index}`, index))
    }
    await batch.commit()
  }
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'rendement-deletion-test',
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

describe('resumable account deletion', () => {
  it.each([0, 1, 450, 451, 1001])('deletes a %i-document history and verifies it from the server', async (count) => {
    const userId = `delete-${count}`
    const db = testEnv.authenticatedContext(userId, { email_verified: true }).firestore()
    await seedDays(db, userId, count)

    const progress: number[] = []
    const result = await deleteAccountDocuments(db, userId, (state) => progress.push(state.deletedCount))
    const remaining = await getDocsFromServer(collection(db, 'users', userId, 'productionDays'))

    expect(result.deletedCount).toBe(count)
    expect(remaining.empty).toBe(true)
    expect(progress.at(-1)).toBe(count)
  })

  it('resumes safely after a completed first batch', async () => {
    const userId = 'delete-resume'
    const db = testEnv.authenticatedContext(userId, { email_verified: true }).firestore()
    await seedDays(db, userId, 451)

    const deletionRef = doc(db, 'users', userId, 'accountState/deletion')
    const firstTimestamp = Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z'))
    await assertSucceeds(setDoc(deletionRef, {
      status: 'deleting',
      requestedAt: firstTimestamp,
      updatedAt: firstTimestamp,
      totalCount: 451,
      deletedCount: 0,
    }))

    const firstBatch = writeBatch(db)
    for (let index = 0; index < 450; index += 1) {
      firstBatch.delete(doc(db, 'users', userId, 'productionDays', `day-${index}`))
    }
    await firstBatch.commit()
    await setDoc(deletionRef, {
      status: 'deleting',
      requestedAt: firstTimestamp,
      updatedAt: Timestamp.fromDate(new Date('2026-11-28T00:00:01.000Z')),
      totalCount: 451,
      deletedCount: 450,
    })

    const result = await deleteAccountDocuments(db, userId)
    const remaining = await getDocsFromServer(collection(db, 'users', userId, 'productionDays'))

    expect(result.deletedCount).toBe(451)
    expect(remaining.empty).toBe(true)
  })

  it('keeps the marker after a failure and resumes without recreating documents', async () => {
    const userId = 'delete-failure-resume'
    const db = testEnv.authenticatedContext(userId, { email_verified: true }).firestore()
    await seedDays(db, userId, 451)

    await expect(
      deleteAccountDocuments(db, userId, undefined, {
        afterBatch: () => {
          throw new Error('simulated network failure')
        },
      }),
    ).rejects.toThrow('simulated network failure')

    const marker = await getDocFromServer(doc(db, 'users', userId, 'accountState/deletion'))
    expect(marker.exists()).toBe(true)
    expect(marker.data().deletedCount).toBe(450)

    const result = await deleteAccountDocuments(db, userId)
    const remaining = await getDocsFromServer(collection(db, 'users', userId, 'productionDays'))
    expect(result.deletedCount).toBe(451)
    expect(remaining.empty).toBe(true)
  })

  it('retires the operator VISA together with the production cleanup', async () => {
    const userId = 'delete-with-visa'
    const db = testEnv.authenticatedContext(userId, { email_verified: true }).firestore()
    await seedDays(db, userId, 1)
    const profile = await reserveOperatorVisa(db, userId, 'DEL')

    const result = await deleteAccountDocuments(db, userId, undefined, {}, profile)

    expect(result.deletedCount).toBe(1)
    expect((await getDoc(doc(db, 'users', userId, 'profile/identity'))).exists()).toBe(false)
    await expect(reserveOperatorVisa(testEnv.authenticatedContext('delete-with-visa-other', { email_verified: true }).firestore(), 'delete-with-visa-other', 'DEL'))
      .rejects.toThrow('Ce visa est déjà utilisé.')
  })
})
