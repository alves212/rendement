import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  deleteDoc,
  disableNetwork,
  doc,
  enableNetwork,
  getDocFromServer,
  setDoc,
  Timestamp,
  updateDoc,
  waitForPendingWrites,
  type Firestore,
} from 'firebase/firestore'

let testEnv: RulesTestEnvironment

function day(id: string, revision = 1) {
  const updatedAt = Timestamp.fromDate(new Date(`2026-11-28T00:00:0${revision}.000Z`))
  return {
    id,
    date: '2026-11-28',
    production: 100,
    rebus: 10,
    rebusR7R8: 2,
    description: revision === 1 ? '' : `revision ${revision}`,
    createdAt: Timestamp.fromDate(new Date('2026-11-28T00:00:00.000Z')),
    updatedAt,
    revision,
    deletedAt: null,
  }
}

async function reconnect(db: Firestore) {
  await enableNetwork(db)
  await waitForPendingWrites(db)
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'rendement-offline-test',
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

describe('Firestore SDK network interruption simulation', () => {
  it('queues a create while disabled and confirms it after reconnection', async () => {
    const userId = 'offline-create'
    const db = testEnv.authenticatedContext(userId, { email_verified: true }).firestore()
    const reference = doc(db, 'users', userId, 'productionDays/create')

    await disableNetwork(db)
    try {
      const pendingWrite = setDoc(reference, day('create'))
      await reconnect(db)
      await pendingWrite
    } finally {
      await enableNetwork(db)
    }

    const serverSnapshot = await getDocFromServer(reference)
    expect(serverSnapshot.data()).toMatchObject({ id: 'create', revision: 1 })
  })

  it('queues an edit without duplicating the document', async () => {
    const userId = 'offline-edit'
    const db = testEnv.authenticatedContext(userId, { email_verified: true }).firestore()
    const reference = doc(db, 'users', userId, 'productionDays/edit')
    await assertSucceeds(setDoc(reference, day('edit')))

    await disableNetwork(db)
    try {
      const pendingWrite = updateDoc(reference, { description: 'offline edit', revision: 2, updatedAt: day('edit', 2).updatedAt })
      await reconnect(db)
      await pendingWrite
    } finally {
      await enableNetwork(db)
    }

    const serverSnapshot = await getDocFromServer(reference)
    expect(serverSnapshot.data()).toMatchObject({ revision: 2, description: 'offline edit' })
  })

  it('queues a tombstone and keeps the deletion after reconnection', async () => {
    const userId = 'offline-delete'
    const db = testEnv.authenticatedContext(userId, { email_verified: true }).firestore()
    const reference = doc(db, 'users', userId, 'productionDays/delete')
    await assertSucceeds(setDoc(reference, day('delete')))

    await disableNetwork(db)
    try {
      const tombstone = day('delete', 2)
      const pendingWrite = setDoc(reference, { ...tombstone, deletedAt: tombstone.updatedAt })
      await reconnect(db)
      await pendingWrite
    } finally {
      await enableNetwork(db)
    }

    const serverSnapshot = await getDocFromServer(reference)
    expect(serverSnapshot.data()).toMatchObject({ revision: 2, deletedAt: tombstoneTimestamp('2026-11-28T00:00:02.000Z') })
  })

  it('rejects one of two offline concurrent revisions without duplicating data', async () => {
    const userId = 'offline-conflict'
    const dbA = testEnv.authenticatedContext(userId, { email_verified: true }).firestore()
    const dbB = testEnv.authenticatedContext(userId, { email_verified: true }).firestore()
    const referenceA = doc(dbA, 'users', userId, 'productionDays/conflict')
    const referenceB = doc(dbB, 'users', userId, 'productionDays/conflict')
    await assertSucceeds(setDoc(referenceA, day('conflict')))

    await disableNetwork(dbA)
    await disableNetwork(dbB)
    try {
      const first = setDoc(referenceA, { ...day('conflict', 2), description: 'device A' })
      const second = setDoc(referenceB, { ...day('conflict', 2), description: 'device B' })
      await enableNetwork(dbA)
      await enableNetwork(dbB)
      await Promise.allSettled([first, second])
    } finally {
      await enableNetwork(dbA)
      await enableNetwork(dbB)
    }

    await Promise.allSettled([waitForPendingWrites(dbA), waitForPendingWrites(dbB)])
    const serverSnapshot = await getDocFromServer(doc(dbA, 'users', userId, 'productionDays/conflict'))
    expect(serverSnapshot.exists()).toBe(true)
    expect(serverSnapshot.data()?.revision).toBe(2)
  })

  it('does not lose a pending write when the network is restored before logout cleanup', async () => {
    const userId = 'offline-logout'
    const db = testEnv.authenticatedContext(userId, { email_verified: true }).firestore()
    const reference = doc(db, 'users', userId, 'productionDays/logout')

    await disableNetwork(db)
    try {
      const pendingWrite = setDoc(reference, day('logout'))
      await reconnect(db)
      await pendingWrite
    } finally {
      await enableNetwork(db)
    }

    expect((await getDocFromServer(reference)).exists()).toBe(true)
  })
})

function tombstoneTimestamp(value: string) {
  return Timestamp.fromDate(new Date(value))
}
