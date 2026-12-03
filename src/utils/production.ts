import { rendementBands } from '../constants/rendement'
import type { DayInput, MonthlyTotals, ProductionDay } from '../types/production'
import { isValidISODate } from './dates'

export const DESCRIPTION_MAX_LENGTH = 150

export function normalizeDescription(description?: string) {
  return typeof description === 'string' ? description.trim() : ''
}

export function createDay(input: DayInput): ProductionDay {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    date: input.date,
    production: input.production,
    rebus: input.rebus,
    rebusR7R8: input.rebusR7R8 ?? 0,
    description: normalizeDescription(input.description),
    createdAt: now,
    updatedAt: now,
  }
}

export function normalizeDay(day: ProductionDay): ProductionDay {
  return {
    ...day,
    rebusR7R8:
      Number.isInteger(day.rebusR7R8) && (day.rebusR7R8 ?? 0) >= 0
        ? day.rebusR7R8
        : 0,
    description: normalizeDescription(day.description),
  }
}

export function validateDay(input: DayInput) {
  if (!isValidISODate(input.date)) return 'Choisissez une date valide.'
  if (!Number.isFinite(input.production) || input.production <= 0) {
    return 'La production doit être supérieure à zéro.'
  }
  if (!Number.isFinite(input.rebus) || input.rebus < 0) {
    return 'Le rebus ne peut pas être négatif.'
  }
  const rebusR7R8 = input.rebusR7R8 ?? 0
  if (!Number.isInteger(rebusR7R8) || rebusR7R8 < 0) {
    return 'Le R7/R8 doit être un entier non négatif.'
  }
  if (input.rebus + rebusR7R8 > input.production) {
    return 'Le total des rebus ne peut pas dépasser la production.'
  }
  if (normalizeDescription(input.description).length > DESCRIPTION_MAX_LENGTH) {
    return `La description ne peut pas dépasser ${DESCRIPTION_MAX_LENGTH} caractères.`
  }
  return null
}

export function getTotals(days: ProductionDay[]): MonthlyTotals {
  const production = days.reduce((sum, day) => sum + day.production, 0)
  const rebus = days.reduce((sum, day) => sum + day.rebus, 0)
  const rebusR7R8 = days.reduce((sum, day) => sum + (day.rebusR7R8 ?? 0), 0)
  const rebusTotal = rebus + rebusR7R8
  const conformes = production - rebusTotal
  const rendementBrut = production > 0 ? (conformes / production) * 100 : 0
  const officielDenominator = production - rebusR7R8
  const rendementOfficiel =
    officielDenominator > 0 ? (conformes / officielDenominator) * 100 : 0

  return {
    production,
    rebus,
    rebusR7R8,
    rebusTotal,
    conformes,
    rendementBrut,
    rendementOfficiel,
    rendement: rendementOfficiel,
  }
}

export function getRendementBand(rendement: number) {
  return [...rendementBands].reverse().find((band) => rendement >= band.min) ?? null
}

export function sortDays(days: ProductionDay[]) {
  return [...days].sort((a, b) => b.date.localeCompare(a.date))
}

export function daysForMonth(days: ProductionDay[], month: string) {
  return sortDays(days.filter((day) => day.date.startsWith(month)))
}

export function chartRows(days: ProductionDay[]) {
  return [...days]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((day) => {
      const rebusR7R8 = day.rebusR7R8 ?? 0
      const rebusTotal = day.rebus + rebusR7R8
      const conformes = day.production - rebusTotal
      const rendementBrut =
        day.production > 0
          ? Number(((conformes / day.production) * 100).toFixed(1))
          : 0
      const officielDenominator = day.production - rebusR7R8
      const rendementOfficiel =
        officielDenominator > 0
          ? Number(((conformes / officielDenominator) * 100).toFixed(1))
          : 0
      return {
        date: day.date.slice(5),
        production: day.production,
        rebus: day.rebus,
        rebusTotal,
        rebusNormal: day.rebus,
        rebusR7R8,
        rendementBrut,
        rendementOfficiel,
      }
    })
}
