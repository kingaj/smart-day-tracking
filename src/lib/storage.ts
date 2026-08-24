import type { AppData, Completions, Goal, Settings } from '@/types'
import { todayKey } from './date'
import { newGoal } from './goals'

export const STORAGE_KEY = 'discipline.v1'
export const DATA_VERSION = 1

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  weekStartsOn: 1,
  successThreshold: 0.8,
  reminders: {
    enabled: true,
    mutedUntil: null,
    mutedIndefinitely: false,
    times: ['09:00', '14:00', '20:00'],
    days: [0, 1, 2, 3, 4, 5, 6],
    skipWhenDayComplete: true,
    dailySummary: false,
    summaryTime: '21:30',
    sound: false,
  },
  onboardingDone: false,
  pinHintDismissed: false,
}

const STARTER_GOALS: Array<Parameters<typeof newGoal>[0]> = [
  { title: 'Wake up before 6:30 AM', emoji: '⏰', category: 'health', schedule: { kind: 'daily' } },
  { title: 'Move for 30 minutes', emoji: '🏃', category: 'health', schedule: { kind: 'weekdays', days: [1, 2, 3, 4, 5, 6] } },
  { title: 'Read 20 pages', emoji: '📚', category: 'mind', schedule: { kind: 'daily' } },
  { title: 'Deep work block', emoji: '💻', category: 'work', schedule: { kind: 'weekdays', days: [1, 2, 3, 4, 5] } },
  { title: 'No screens after 10 PM', emoji: '😴', category: 'health', schedule: { kind: 'daily' } },
  { title: 'Track today’s spending', emoji: '💰', category: 'finance', schedule: { kind: 'daily' } },
  { title: 'Call someone I love', emoji: '❤️', category: 'relationships', schedule: { kind: 'timesPerWeek', target: 3 } },
]

export function seedGoals(): Goal[] {
  const start = todayKey()
  return STARTER_GOALS.map((partial, index) => newGoal(partial, index, start))
}

export function emptyData(withSeed: boolean): AppData {
  return {
    version: DATA_VERSION,
    goals: withSeed ? seedGoals() : [],
    completions: {},
    settings: structuredClone(DEFAULT_SETTINGS),
    updatedAt: new Date().toISOString(),
  }
}

function mergeSettings(raw: unknown): Settings {
  const base = structuredClone(DEFAULT_SETTINGS)
  if (!raw || typeof raw !== 'object') return base
  const input = raw as Partial<Settings>
  return {
    ...base,
    ...input,
    reminders: { ...base.reminders, ...(input.reminders ?? {}) },
  }
}

function sanitiseCompletions(raw: unknown): Completions {
  if (!raw || typeof raw !== 'object') return {}
  const out: Completions = {}
  for (const [date, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !value || typeof value !== 'object') continue
    const day: Record<string, true> = {}
    for (const [goalId, done] of Object.entries(value as Record<string, unknown>)) {
      if (done) day[goalId] = true
    }
    if (Object.keys(day).length > 0) out[date] = day
  }
  return out
}

function sanitiseGoals(raw: unknown): Goal[] {
  if (!Array.isArray(raw)) return []
  const today = todayKey()
  return raw
    .filter((g): g is Record<string, unknown> => !!g && typeof g === 'object' && typeof g.title === 'string')
    .map((g, index) => newGoal(g as unknown as Goal, typeof g.order === 'number' ? g.order : index, today))
    .sort((a, b) => a.order - b.order)
    .map((goal, index) => ({ ...goal, order: index }))
}

export function parseData(raw: string): AppData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<AppData>
    return {
      version: DATA_VERSION,
      goals: sanitiseGoals(parsed.goals),
      completions: sanitiseCompletions(parsed.completions),
      settings: mergeSettings(parsed.settings),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    }
  } catch {
    return null
  }
}

export function loadData(): AppData {
  if (typeof localStorage === 'undefined') return emptyData(true)
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return emptyData(true)
  return parseData(raw) ?? emptyData(true)
}

let writeTimer: ReturnType<typeof setTimeout> | undefined

export function saveData(data: AppData): void {
  if (typeof localStorage === 'undefined') return
  clearTimeout(writeTimer)
  writeTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch (error) {
      console.error('Could not persist your data', error)
    }
  }, 120)
}

/** Written synchronously so the service worker can read it without the app running. */
export function saveDataNow(data: AppData): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch (error) {
    console.error('Could not persist your data', error)
  }
}

export function exportData(data: AppData): string {
  return JSON.stringify({ ...data, exportedAt: new Date().toISOString() }, null, 2)
}

export function downloadBackup(data: AppData): void {
  const blob = new Blob([exportData(data)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `discipline-backup-${todayKey()}.json`
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function toCsv(goals: Goal[], completions: Completions, dates: string[]): string {
  const head = ['Goal', 'Category', 'Schedule', ...dates]
  const rows = goals.map((goal) => [
    `"${goal.title.replaceAll('"', '""')}"`,
    goal.category,
    goal.schedule.kind,
    ...dates.map((d) => (completions[d]?.[goal.id] ? '1' : '0')),
  ])
  return [head.join(','), ...rows.map((r) => r.join(','))].join('\n')
}

export function downloadCsv(goals: Goal[], completions: Completions, dates: string[]): void {
  const blob = new Blob([toCsv(goals, completions, dates)], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `discipline-${dates[0]}-to-${dates[dates.length - 1]}.csv`
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
