import type { Completions, DateKey, Goal, Schedule } from '@/types'
import { fromKey, startOfWeek, toKey } from './date'

export interface Category {
  id: string
  label: string
  emoji: string
  color: string
}

export const CATEGORIES: Category[] = [
  { id: 'health', label: 'Health & Fitness', emoji: '💪', color: '#22c55e' },
  { id: 'mind', label: 'Mind & Learning', emoji: '🧠', color: '#8b5cf6' },
  { id: 'work', label: 'Work & Career', emoji: '💼', color: '#3b82f6' },
  { id: 'finance', label: 'Money', emoji: '💰', color: '#eab308' },
  { id: 'relationships', label: 'Relationships', emoji: '❤️', color: '#f43f5e' },
  { id: 'spirit', label: 'Spirit & Calm', emoji: '🧘', color: '#06b6d4' },
  { id: 'chores', label: 'Home & Chores', emoji: '🏠', color: '#f97316' },
  { id: 'other', label: 'Other', emoji: '✨', color: '#64748b' },
]

export const CATEGORY_MAP: Record<string, Category> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
)

export function categoryOf(id: string): Category {
  return CATEGORY_MAP[id] ?? CATEGORY_MAP.other
}

export const GOAL_COLORS = [
  '#22c55e', '#10b981', '#06b6d4', '#3b82f6', '#6366f1',
  '#8b5cf6', '#d946ef', '#f43f5e', '#f97316', '#eab308',
]

export const GOAL_EMOJIS = [
  '🎯', '💪', '🏃', '🧘', '📚', '💧', '🥗', '😴', '🚭', '🧠',
  '💰', '📝', '🎸', '🧹', '☎️', '🌱', '⏰', '🙏', '🚶', '💻',
]

export function isArchived(goal: Goal): boolean {
  return goal.archivedAt !== null
}

/** Goals the user is expected to tick on a given date. */
export function isDueOn(goal: Goal, date: DateKey): boolean {
  if (date < goal.startDate) return false
  if (goal.archivedAt !== null && date > goal.archivedAt) return false
  const schedule = goal.schedule
  switch (schedule.kind) {
    case 'daily':
      return true
    case 'weekdays':
      return schedule.days.includes(fromKey(date).getDay())
    case 'timesPerWeek':
      // Flexible goals are tickable any day; the weekly target drives scoring.
      return true
  }
}

/** Goals that count towards the day's score (`timesPerWeek` goals are excluded). */
export function scheduledGoals(goals: Goal[], date: DateKey): Goal[] {
  return goals.filter((g) => isDueOn(g, date) && g.schedule.kind !== 'timesPerWeek')
}

/** Every goal that can be ticked on a date, including flexible weekly ones. */
export function tickableGoals(goals: Goal[], date: DateKey): Goal[] {
  return goals.filter((g) => isDueOn(g, date))
}

export function isDone(completions: Completions, date: DateKey, goalId: string): boolean {
  return completions[date]?.[goalId] === true
}

export interface DayScore {
  date: DateKey
  due: number
  done: number
  /** 0–1. Days with nothing scheduled report `null` so they can be skipped. */
  rate: number | null
  extras: number
}

export function scoreDay(goals: Goal[], completions: Completions, date: DateKey): DayScore {
  const due = scheduledGoals(goals, date)
  const dayMap = completions[date] ?? {}
  let done = 0
  for (const goal of due) if (dayMap[goal.id]) done++
  const dueIds = new Set(due.map((g) => g.id))
  let extras = 0
  for (const id of Object.keys(dayMap)) if (!dueIds.has(id)) extras++
  return {
    date,
    due: due.length,
    done,
    rate: due.length === 0 ? null : done / due.length,
    extras,
  }
}

/** Times a flexible goal was ticked in the week containing `date`. */
export function weeklyProgress(
  goal: Goal,
  completions: Completions,
  date: DateKey,
  weekStartsOn: 0 | 1,
): { done: number; target: number } {
  const target = goal.schedule.kind === 'timesPerWeek' ? goal.schedule.target : 7
  const start = startOfWeek(fromKey(date), weekStartsOn)
  let done = 0
  for (let i = 0; i < 7; i++) {
    const key = toKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))
    if (completions[key]?.[goal.id]) done++
  }
  return { done, target }
}

export function describeSchedule(schedule: Schedule, weekStartsOn: 0 | 1): string {
  switch (schedule.kind) {
    case 'daily':
      return 'Every day'
    case 'weekdays': {
      const days = schedule.days
      if (days.length === 7) return 'Every day'
      if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return 'Weekdays'
      if (days.length === 2 && [0, 6].every((d) => days.includes(d))) return 'Weekends'
      const order = Array.from({ length: 7 }, (_, i) => (i + weekStartsOn) % 7)
      const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      return order.filter((d) => days.includes(d)).map((d) => names[d]).join(', ') || 'No days'
    }
    case 'timesPerWeek':
      return `${schedule.target}× per week`
  }
}

export function newGoal(partial: Partial<Goal> & { title: string }, order: number, startDate: DateKey): Goal {
  const category = partial.category ?? 'other'
  return {
    id: partial.id ?? crypto.randomUUID(),
    title: partial.title,
    note: partial.note ?? '',
    emoji: partial.emoji ?? '🎯',
    category,
    color: partial.color ?? categoryOf(category).color,
    schedule: partial.schedule ?? { kind: 'daily' },
    startDate: partial.startDate ?? startDate,
    archivedAt: partial.archivedAt ?? null,
    order,
    createdAt: partial.createdAt ?? new Date().toISOString(),
  }
}
