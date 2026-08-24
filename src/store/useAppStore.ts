import { useMemo } from 'react'
import { create } from 'zustand'
import type { AppData, Goal, ReminderSettings, Settings } from '@/types'
import { todayKey } from '@/lib/date'
import { newGoal } from '@/lib/goals'
import { emptyData, loadData, parseData, saveData, saveDataNow } from '@/lib/storage'

interface AppState extends AppData {
  /** Hydrated from localStorage on first render. */
  toggle: (goalId: string, date: string) => void
  setDone: (goalId: string, date: string, done: boolean) => void
  toggleAllForDay: (date: string, done: boolean) => void

  addGoal: (draft: Partial<Goal> & { title: string }) => Goal
  updateGoal: (id: string, patch: Partial<Goal>) => void
  deleteGoal: (id: string) => void
  archiveGoal: (id: string) => void
  restoreGoal: (id: string) => void
  moveGoal: (id: string, direction: -1 | 1) => void
  reorderGoals: (orderedIds: string[]) => void

  setSettings: (patch: Partial<Settings>) => void
  setReminders: (patch: Partial<ReminderSettings>) => void
  muteFor: (hours: number) => void
  muteToday: () => void
  unmute: () => void

  replaceData: (raw: string) => { ok: true } | { ok: false; error: string }
  resetAll: (withSeed: boolean) => void
  clearHistory: () => void
}

function persist(data: AppData) {
  saveData(data)
}

export const useAppStore = create<AppState>((set, get) => ({
  ...loadData(),

  toggle: (goalId, date) => {
    const done = get().completions[date]?.[goalId] === true
    get().setDone(goalId, date, !done)
  },

  setDone: (goalId, date, done) =>
    set((state) => {
      const completions = { ...state.completions }
      const day = { ...(completions[date] ?? {}) }
      if (done) {
        day[goalId] = true
      } else {
        delete day[goalId]
      }
      if (Object.keys(day).length === 0) {
        delete completions[date]
      } else {
        completions[date] = day
      }
      const next = { ...state, completions, updatedAt: new Date().toISOString() }
      persist(next)
      return { completions, updatedAt: next.updatedAt }
    }),

  toggleAllForDay: (date, done) =>
    set((state) => {
      const active = state.goals.filter((g) => g.archivedAt === null && date >= g.startDate)
      const completions = { ...state.completions }
      if (done) {
        completions[date] = Object.fromEntries(active.map((g) => [g.id, true as const]))
      } else {
        delete completions[date]
      }
      const next = { ...state, completions, updatedAt: new Date().toISOString() }
      persist(next)
      return { completions, updatedAt: next.updatedAt }
    }),

  addGoal: (draft) => {
    const goal = newGoal(draft, get().goals.length, draft.startDate ?? todayKey())
    set((state) => {
      const goals = [...state.goals, goal]
      const next = { ...state, goals, updatedAt: new Date().toISOString() }
      persist(next)
      return { goals, updatedAt: next.updatedAt }
    })
    return goal
  },

  updateGoal: (id, patch) =>
    set((state) => {
      const goals = state.goals.map((g) => (g.id === id ? { ...g, ...patch } : g))
      const next = { ...state, goals, updatedAt: new Date().toISOString() }
      persist(next)
      return { goals, updatedAt: next.updatedAt }
    }),

  deleteGoal: (id) =>
    set((state) => {
      const goals = state.goals.filter((g) => g.id !== id).map((g, i) => ({ ...g, order: i }))
      const completions: typeof state.completions = {}
      for (const [date, day] of Object.entries(state.completions)) {
        const { [id]: _removed, ...rest } = day
        if (Object.keys(rest).length > 0) completions[date] = rest
      }
      const next = { ...state, goals, completions, updatedAt: new Date().toISOString() }
      persist(next)
      return { goals, completions, updatedAt: next.updatedAt }
    }),

  archiveGoal: (id) => get().updateGoal(id, { archivedAt: todayKey() }),
  restoreGoal: (id) => get().updateGoal(id, { archivedAt: null }),

  moveGoal: (id, direction) =>
    set((state) => {
      const goals = [...state.goals].sort((a, b) => a.order - b.order)
      const index = goals.findIndex((g) => g.id === id)
      const target = index + direction
      if (index < 0 || target < 0 || target >= goals.length) return {}
      ;[goals[index], goals[target]] = [goals[target], goals[index]]
      const reordered = goals.map((g, i) => ({ ...g, order: i }))
      const next = { ...state, goals: reordered, updatedAt: new Date().toISOString() }
      persist(next)
      return { goals: reordered, updatedAt: next.updatedAt }
    }),

  reorderGoals: (orderedIds) =>
    set((state) => {
      const map = new Map(state.goals.map((g) => [g.id, g]))
      const goals: Goal[] = []
      orderedIds.forEach((id, index) => {
        const goal = map.get(id)
        if (goal) {
          goals.push({ ...goal, order: index })
          map.delete(id)
        }
      })
      for (const leftover of map.values()) goals.push({ ...leftover, order: goals.length })
      const next = { ...state, goals, updatedAt: new Date().toISOString() }
      persist(next)
      return { goals, updatedAt: next.updatedAt }
    }),

  setSettings: (patch) =>
    set((state) => {
      const settings = { ...state.settings, ...patch }
      const next = { ...state, settings, updatedAt: new Date().toISOString() }
      persist(next)
      return { settings, updatedAt: next.updatedAt }
    }),

  setReminders: (patch) =>
    set((state) => {
      const settings = { ...state.settings, reminders: { ...state.settings.reminders, ...patch } }
      const next = { ...state, settings, updatedAt: new Date().toISOString() }
      persist(next)
      return { settings, updatedAt: next.updatedAt }
    }),

  muteFor: (hours) =>
    get().setReminders({
      mutedUntil: new Date(Date.now() + hours * 3_600_000).toISOString(),
      mutedIndefinitely: false,
    }),

  muteToday: () => {
    const end = new Date()
    end.setHours(23, 59, 59, 999)
    get().setReminders({ mutedUntil: end.toISOString(), mutedIndefinitely: false })
  },

  unmute: () => get().setReminders({ mutedUntil: null, mutedIndefinitely: false, enabled: true }),

  replaceData: (raw) => {
    const parsed = parseData(raw)
    if (!parsed) return { ok: false, error: 'That file is not valid Discipline backup JSON.' }
    if (parsed.goals.length === 0 && Object.keys(parsed.completions).length === 0) {
      return { ok: false, error: 'That backup contains no goals or history.' }
    }
    saveDataNow(parsed)
    set(parsed)
    return { ok: true }
  },

  resetAll: (withSeed) => {
    const fresh = emptyData(withSeed)
    saveDataNow(fresh)
    set(fresh)
  },

  clearHistory: () =>
    set((state) => {
      const next = { ...state, completions: {}, updatedAt: new Date().toISOString() }
      saveDataNow(next)
      return { completions: {}, updatedAt: next.updatedAt }
    }),
}))

/**
 * Derived lists are memoised on the raw `goals` array rather than selected with
 * a filtering selector — zustand compares selector output by reference, and a
 * fresh array every render would re-render forever.
 */
export function useActiveGoals(): Goal[] {
  const goals = useAppStore((state) => state.goals)
  return useMemo(
    () => goals.filter((g) => g.archivedAt === null).sort((a, b) => a.order - b.order),
    [goals],
  )
}

export function useArchivedGoals(): Goal[] {
  const goals = useAppStore((state) => state.goals)
  return useMemo(
    () => goals.filter((g) => g.archivedAt !== null).sort((a, b) => a.order - b.order),
    [goals],
  )
}
