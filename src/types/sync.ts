import type { ProductionDay } from './production'

export type SyncMode = 'local' | 'cloud'

export type SyncStatus =
  | 'local'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'pending'
  | 'error'

export type CloudProductionDocument = {
  id: string
  date: string
  production: number
  rebus: number
  rebusR7R8: number
  description: string
  createdAt: string
  updatedAt: string
  revision: number
  deletedAt: string | null
}

export type SyncConflict = {
  id: string
  local: ProductionDay
  remote: ProductionDay
  localDeleted?: boolean
}
