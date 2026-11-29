import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  waitForPendingWrites,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore'
import type { ProductionDay } from '../types/production'
import type { CloudProductionDocument } from '../types/sync'
import { normalizeDay, normalizeDescription } from '../utils/production'
import { isValidISODate } from '../utils/dates'

export const LOCAL_BACKUP_KEY = 'rendement-production-backup-v1'

export type CloudSnapshot = {
  days: ProductionDay[]
  deletedIds: string[]
  records: Record<
    string,
    { day: ProductionDay; revision: number; deletedAt: string | null; hasPendingWrites: boolean }
  >
  fromCache: boolean
  hasPendingWrites: boolean
}

function toTimestamp(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? Timestamp.now() : Timestamp.fromDate(date)
}

export function nextMonotonicIsoTimestamp(previous: string, now: Date) {
  const previousMs = Date.parse(previous)
  const candidateMs = now.getTime()
  const nextMs = Number.isFinite(previousMs)
    ? Math.max(candidateMs, previousMs + 1)
    : candidateMs

  return new Date(nextMs).toISOString()
}

function timestampToIso(value: unknown, fallback: string) {
  if (value instanceof Timestamp) return value.toDate().toISOString()
  if (typeof value === 'object' && value && 'toDate' in value) {
    const date = (value as { toDate: () => Date }).toDate()
    if (date instanceof Date) return date.toISOString()
  }
  return fallback
}

function dayFromCloudDocument(data: Record<string, unknown>, id: string): ProductionDay | null {
  if (
    typeof data.date !== 'string' ||
    !isValidISODate(data.date) ||
    typeof data.production !== 'number' ||
    typeof data.rebus !== 'number'
  ) {
    return null
  }

  return normalizeDay({
    id,
    date: data.date,
    production: data.production,
    rebus: data.rebus,
    rebusR7R8: typeof data.rebusR7R8 === 'number' ? data.rebusR7R8 : 0,
    description: normalizeDescription(typeof data.description === 'string' ? data.description : ''),
    createdAt: timestampToIso(data.createdAt, new Date().toISOString()),
    updatedAt: timestampToIso(data.updatedAt, new Date().toISOString()),
  })
}

export function listenToProductionDays(
  db: Firestore,
  userId: string,
  onData: (snapshot: CloudSnapshot) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const daysRef = collection(db, 'users', userId, 'productionDays')

  return onSnapshot(
    daysRef,
    { includeMetadataChanges: true },
    (snapshot) => {
      const days: ProductionDay[] = []
      const deletedIds: string[] = []
      const records: CloudSnapshot['records'] = {}

      snapshot.docs.forEach((cloudDoc) => {
        const data = cloudDoc.data({ serverTimestamps: 'estimate' }) as Record<string, unknown>
        const day = dayFromCloudDocument(data, cloudDoc.id)
        const isDeleted = data.deletedAt instanceof Timestamp ||
          (typeof data.deletedAt === 'object' && data.deletedAt !== null)

        if (!day) return
        const deletedAt = isDeleted ? timestampToIso(data.deletedAt, new Date().toISOString()) : null
        records[cloudDoc.id] = {
          day,
          revision: typeof data.revision === 'number' ? data.revision : 1,
          deletedAt,
          hasPendingWrites: cloudDoc.metadata.hasPendingWrites,
        }
        if (isDeleted) deletedIds.push(cloudDoc.id)
        else days.push(day)
      })

      onData({
        days,
        deletedIds,
        records,
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      })
    },
    (error) => onError(error),
  )
}

export function toCloudDocument(
  day: ProductionDay,
  revision: number,
  deletedAt: string | null = null,
): CloudProductionDocument {
  return {
    id: day.id,
    date: day.date,
    production: day.production,
    rebus: day.rebus,
    rebusR7R8: day.rebusR7R8 ?? 0,
    description: normalizeDescription(day.description),
    createdAt: day.createdAt,
    updatedAt: day.updatedAt,
    revision,
    deletedAt,
  }
}

export function createTombstone(day: ProductionDay, previousRevision: number, now = new Date()): CloudProductionDocument {
  if (!Number.isInteger(previousRevision) || previousRevision < 0) {
    throw new Error('La révision précédente est invalide.')
  }

  const timestamp = nextMonotonicIsoTimestamp(day.updatedAt, now)

  return toCloudDocument(
    { ...day, updatedAt: timestamp },
    previousRevision + 1,
    timestamp,
  )
}

function shouldUseServerTimestamps() {
  return typeof navigator !== 'undefined' && navigator.onLine
}

function toFirestoreData(cloudDay: CloudProductionDocument, useServerTimestamps = false) {
  const tombstone = cloudDay.deletedAt !== null

  return {
    ...cloudDay,
    createdAt: toTimestamp(cloudDay.createdAt),
    updatedAt: tombstone && useServerTimestamps ? serverTimestamp() : toTimestamp(cloudDay.updatedAt),
    deletedAt: tombstone
      ? useServerTimestamps
        ? serverTimestamp()
        : toTimestamp(cloudDay.deletedAt!)
      : null,
  }
}

export async function writeProductionDay(
  db: Firestore,
  userId: string,
  day: ProductionDay,
  revision: number,
  deletedAt: string | null = null,
  previousUpdatedAt?: string,
) {
  const candidateDate = new Date(Math.max(
    Date.now(),
    Number.isFinite(Date.parse(day.updatedAt)) ? Date.parse(day.updatedAt) : 0,
  ))
  const updatedAt = previousUpdatedAt
    ? nextMonotonicIsoTimestamp(previousUpdatedAt, candidateDate)
    : day.updatedAt
  const cloudDay = toCloudDocument({ ...day, updatedAt }, revision, deletedAt)
  await setDoc(doc(db, 'users', userId, 'productionDays', day.id), toFirestoreData(cloudDay))
  await waitForPendingWrites(db)
  return cloudDay
}

export async function writeTombstone(
  db: Firestore,
  userId: string,
  day: ProductionDay,
  previousRevision: number,
  now = new Date(),
) {
  const tombstone = createTombstone(day, previousRevision, now)
  await setDoc(
    doc(db, 'users', userId, 'productionDays', day.id),
    toFirestoreData(tombstone, shouldUseServerTimestamps()),
  )
  await waitForPendingWrites(db)
  return tombstone
}

export function dayContentEqual(left: ProductionDay, right: ProductionDay) {
  return (
    left.date === right.date &&
    left.production === right.production &&
    left.rebus === right.rebus &&
    (left.rebusR7R8 ?? 0) === (right.rebusR7R8 ?? 0) &&
    normalizeDescription(left.description) === normalizeDescription(right.description)
  )
}

export function createLocalBackup(days: ProductionDay[]) {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(
    LOCAL_BACKUP_KEY,
    JSON.stringify({ version: 1, createdAt: new Date().toISOString(), days }),
  )
}

export function exportDaysAsJson(days: ProductionDay[]) {
  return JSON.stringify(
    { app: 'rendement', version: 1, exportedAt: new Date().toISOString(), days },
    null,
    2,
  )
}

export async function prepareFirestoreLogout(db: Firestore) {
  await waitForPendingWrites(db)
}
