import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { monthKey, shiftMonth } from '../utils/dates'
import { createDay, normalizeDay, normalizeDescription } from '../utils/production'
import type { DayInput, ProductionDay } from '../types/production'
import type { SyncMode, SyncStatus } from '../types/sync'

type ProductionStore = {
  /** The legacy `days` field remains the local-only dataset for v1 persistence. */
  days: ProductionDay[]
  cloudDays: ProductionDay[]
  cloudDeletedIds: string[]
  cloudDeletedDays: ProductionDay[]
  syncMode: SyncMode
  syncStatus: SyncStatus
  syncError: string | null
  activeUserId: string | null
  cloudDeletionInProgress: boolean
  currentMonth: string
  historyOpen: boolean
  addDay: (input: DayInput) => void
  updateDay: (id: string, input: DayInput) => void
  deleteDay: (id: string) => void
  resetAll: () => void
  toggleHistory: () => void
  setCurrentMonth: (month: string) => void
  moveMonth: (offset: number) => void
  setCloudMode: (userId: string, days: ProductionDay[]) => void
  setCloudSnapshot: (days: ProductionDay[], deletedIds: string[]) => void
  replaceCloudDays: (days: ProductionDay[]) => void
  setSyncStatus: (status: SyncStatus, error?: string | null) => void
  setCloudDeletionInProgress: (value: boolean) => void
  markCloudDeleted: (id: string) => void
  clearCloudSession: () => void
}

type PersistedProductionState = {
  days?: ProductionDay[]
  currentMonth?: string
  historyOpen?: boolean
}

export const useProductionStore = create<ProductionStore>()(
  persist(
    (set, get) => ({
      days: [],
      cloudDays: [],
      cloudDeletedIds: [],
      cloudDeletedDays: [],
      syncMode: 'local',
      syncStatus: 'local',
      syncError: null,
      activeUserId: null,
      cloudDeletionInProgress: false,
      currentMonth: monthKey(new Date()),
      historyOpen: false,
      addDay: (input) =>
        set((state) => {
          if (state.syncMode === 'cloud' && state.cloudDeletionInProgress) return {}
          const day = createDay(input)
          return state.syncMode === 'cloud'
            ? { cloudDays: [day, ...state.cloudDays] }
            : { days: [day, ...state.days] }
        }),
      updateDay: (id, input) =>
        set((state) => {
          if (state.syncMode === 'cloud' && state.cloudDeletionInProgress) return {}
          const update = (day: ProductionDay) =>
            day.id === id
              ? {
                  ...day,
                  ...input,
                  ...(input.description !== undefined
                    ? { description: normalizeDescription(input.description) }
                    : {}),
                  updatedAt: new Date().toISOString(),
                }
              : day

          return state.syncMode === 'cloud'
            ? { cloudDays: state.cloudDays.map(update) }
            : { days: state.days.map(update) }
        }),
      deleteDay: (id) =>
        set((state) => {
          if (state.syncMode === 'cloud' && state.cloudDeletionInProgress) return {}
          if (state.syncMode !== 'cloud') {
            return { days: state.days.filter((day) => day.id !== id) }
          }

          const deletedDay = state.cloudDays.find((day) => day.id === id)
          return {
            cloudDays: state.cloudDays.filter((day) => day.id !== id),
            cloudDeletedIds: state.cloudDeletedIds.includes(id)
              ? state.cloudDeletedIds
              : [...state.cloudDeletedIds, id],
            cloudDeletedDays:
              deletedDay && !state.cloudDeletedDays.some((day) => day.id === id)
                ? [...state.cloudDeletedDays, deletedDay]
                : state.cloudDeletedDays,
          }
        }),
      resetAll: () =>
        set((state) => {
          if (state.syncMode === 'cloud' && state.cloudDeletionInProgress) return {}
          return state.syncMode === 'cloud'
            ? {
                cloudDays: [],
                cloudDeletedIds: Array.from(
                  new Set([...state.cloudDeletedIds, ...state.cloudDays.map((day) => day.id)]),
                ),
                cloudDeletedDays: [
                  ...state.cloudDeletedDays,
                  ...state.cloudDays.filter(
                    (day) => !state.cloudDeletedDays.some((deletedDay) => deletedDay.id === day.id),
                  ),
                ],
                historyOpen: false,
                currentMonth: monthKey(new Date()),
              }
            : { days: [], historyOpen: false, currentMonth: monthKey(new Date()) }
        }),
      toggleHistory: () => set((state) => ({ historyOpen: !state.historyOpen })),
      setCurrentMonth: (currentMonth) => set({ currentMonth }),
      moveMonth: (offset) => {
        const nextMonth = shiftMonth(get().currentMonth, offset)
        set({ currentMonth: nextMonth })
      },
      setCloudMode: (activeUserId, cloudDays) =>
        set({
          activeUserId,
          cloudDays: cloudDays.map(normalizeDay),
          cloudDeletedIds: [],
          cloudDeletedDays: [],
          syncMode: 'cloud',
          syncStatus: 'syncing',
          syncError: null,
          cloudDeletionInProgress: false,
        }),
      setCloudSnapshot: (cloudDays, cloudDeletedIds) =>
        set((state) => ({
          cloudDays: cloudDays.map(normalizeDay),
          cloudDeletedIds: Array.from(new Set([...state.cloudDeletedIds, ...cloudDeletedIds])),
        })),
      replaceCloudDays: (cloudDays) => set({ cloudDays: cloudDays.map(normalizeDay) }),
      setSyncStatus: (syncStatus, syncError = null) => set({ syncStatus, syncError }),
      setCloudDeletionInProgress: (cloudDeletionInProgress) => set({ cloudDeletionInProgress }),
      markCloudDeleted: (id) =>
        set((state) => ({
          cloudDeletedIds: state.cloudDeletedIds.filter((deletedId) => deletedId !== id),
          cloudDeletedDays: state.cloudDeletedDays.filter((day) => day.id !== id),
        })),
      clearCloudSession: () =>
        set({
          cloudDays: [],
          cloudDeletedIds: [],
          cloudDeletedDays: [],
          syncMode: 'local',
          syncStatus: 'local',
          syncError: null,
          activeUserId: null,
          cloudDeletionInProgress: false,
        }),
    }),
    {
      name: 'rendement-production-v1',
      version: 3,
      migrate: (persistedState) => {
        const state = persistedState as PersistedProductionState

        return {
          ...state,
          days: (state.days ?? []).map(normalizeDay),
        }
      },
      partialize: (state) => ({
        days: state.days,
        currentMonth: state.currentMonth,
        historyOpen: state.historyOpen,
      }),
    },
  ),
)
