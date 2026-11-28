export type ProductionDay = {
  id: string
  date: string
  production: number
  rebus: number
  rebusR7R8?: number
  description?: string
  createdAt: string
  updatedAt: string
}

export type DayInput = {
  date: string
  production: number
  rebus: number
  rebusR7R8?: number
  description?: string
}

export type MonthlyTotals = {
  production: number
  rebus: number
  rebusR7R8: number
  rebusTotal: number
  conformes: number
  rendementBrut: number
  rendementOfficiel: number
  /** Backward-compatible alias for the official score. */
  rendement: number
}

export type RendementBand = {
  label: string
  min: number
  color: string
  accent: string
}
