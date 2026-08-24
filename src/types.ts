/** A calendar day in local time, formatted `YYYY-MM-DD`. */
export type DateKey = string

export type ScheduleKind = 'daily' | 'weekdays' | 'timesPerWeek'

export type Schedule =
  | { kind: 'daily' }
  /** `days` uses JS weekday numbers: 0 = Sunday … 6 = Saturday. */
  | { kind: 'weekdays'; days: number[] }
  /** Flexible goal: hit it `target` times in any given week. */
  | { kind: 'timesPerWeek'; target: number }

export interface Goal {
  id: string
  title: string
  note: string
  emoji: string
  /** Key into `CATEGORIES`. */
  category: string
  /** Tailwind-independent accent, stored as an OKLCH-safe hex. */
  color: string
  schedule: Schedule
  /** Goal is only expected from this day onwards. */
  startDate: DateKey
  /** Set when the user archives instead of deletes, so history survives. */
  archivedAt: string | null
  order: number
  createdAt: string
}

/** `completions[date][goalId] === true` when that goal was ticked that day. */
export type Completions = Record<DateKey, Record<string, true>>

export type ThemeMode = 'system' | 'light' | 'dark'

export interface ReminderSettings {
  /** Master switch; independent from the browser permission state. */
  enabled: boolean
  /** Mute everything until this ISO timestamp (null = not muted). */
  mutedUntil: string | null
  /** Mute forever until the user turns it back on. */
  mutedIndefinitely: boolean
  /** Local `HH:mm` strings. Three by default, user editable. */
  times: string[]
  /** Weekdays reminders fire on (0 = Sunday). */
  days: number[]
  /** Skip a reminder when every goal for the day is already done. */
  skipWhenDayComplete: boolean
  /** Also fire a short end-of-day wrap-up with the day's score. */
  dailySummary: boolean
  /** Local `HH:mm` for that wrap-up. */
  summaryTime: string
  /** Play a soft chime alongside the notification. */
  sound: boolean
}

export interface Settings {
  theme: ThemeMode
  /** 0 = weeks start Sunday, 1 = Monday. */
  weekStartsOn: 0 | 1
  /** Percentage of the day's goals that counts as a "successful" day. */
  successThreshold: number
  reminders: ReminderSettings
  /** Shown once, then dismissed. */
  onboardingDone: boolean
  pinHintDismissed: boolean
}

export interface AppData {
  version: number
  goals: Goal[]
  completions: Completions
  settings: Settings
  updatedAt: string
}

export type RangePreset = 'week' | 'twoWeeks' | 'month'
export type AnalyticsRange = 7 | 30 | 90 | 365
