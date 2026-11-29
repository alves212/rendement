export type MonthlyRankingEntry = {
  visa: string
  rendementOfficiel: number
  updatedAt: string | null
}

export type MonthlyRankingStatus =
  | 'disabled'
  | 'loading'
  | 'ready'
  | 'offline'
  | 'error'

export type MonthlyRankingSnapshot = {
  entries: MonthlyRankingEntry[]
  fromCache: boolean
  hasPendingWrites: boolean
}

export type RankingVisibilityState = 'unknown' | 'enabled' | 'disabled' | 'offline'
