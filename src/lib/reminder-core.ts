/**
 * Reminder scheduling logic, shared verbatim between the page and the service
 * worker. Keep this file free of DOM and React imports.
 */

export interface ReminderSnapshot {
  /** `HH:mm` slots the user wants to be nudged at. */
  times: string[]
  /** Weekday numbers reminders fire on (0 = Sunday). */
  days: number[]
  enabled: boolean
  mutedIndefinitely: boolean
  mutedUntil: string | null
  skipWhenDayComplete: boolean
  /** Snapshot of the day's progress, refreshed by the page on every change. */
  date: string
  due: number
  done: number
  pending: string[]
  /** `HH:mm` of an optional end-of-day summary. */
  summaryTime: string | null
  /** Play a chime alongside the notification. */
  sound: boolean
  updatedAt: number
}

export const SNAPSHOT_KEY = 'reminder-snapshot'
export const FIRED_KEY = 'reminder-fired'

/** How late a slot may still fire — a tab woken at 09:47 should not replay 09:00. */
export const CATCH_UP_MINUTES = 45

export function isMuted(snapshot: ReminderSnapshot, now: Date): boolean {
  if (!snapshot.enabled) return true
  if (snapshot.mutedIndefinitely) return true
  if (snapshot.mutedUntil && new Date(snapshot.mutedUntil).getTime() > now.getTime()) return true
  return false
}

function minutesOf(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm)
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (h > 23 || m > 59) return null
  return h * 60 + m
}

function dateKeyOf(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export interface DueSlot {
  /** Stable id: `YYYY-MM-DD@HH:mm`, used to guarantee one fire per slot. */
  id: string
  time: string
  kind: 'reminder' | 'summary'
}

/** Slots that should have fired by `now` and have not been fired yet. */
export function dueSlots(
  snapshot: ReminderSnapshot,
  fired: string[],
  now: Date,
): DueSlot[] {
  if (isMuted(snapshot, now)) return []
  if (!snapshot.days.includes(now.getDay())) return []

  const today = dateKeyOf(now)
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const firedSet = new Set(fired)
  const slots: DueSlot[] = []

  const candidates: Array<{ time: string; kind: 'reminder' | 'summary' }> = [
    ...snapshot.times.map((time) => ({ time, kind: 'reminder' as const })),
  ]
  if (snapshot.summaryTime) candidates.push({ time: snapshot.summaryTime, kind: 'summary' })

  for (const candidate of candidates) {
    const minutes = minutesOf(candidate.time)
    if (minutes === null) continue
    if (minutes > nowMinutes) continue
    if (nowMinutes - minutes > CATCH_UP_MINUTES) continue
    const id = `${today}@${candidate.time}${candidate.kind === 'summary' ? '#summary' : ''}`
    if (firedSet.has(id)) continue
    slots.push({ id, time: candidate.time, kind: candidate.kind })
  }
  return slots
}

/** Drop slot ids from earlier days so the list cannot grow without bound. */
export function pruneFired(fired: string[], now: Date): string[] {
  const today = dateKeyOf(now)
  const pad = (n: number) => String(n).padStart(2, '0')
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  const yesterdayKey = `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`
  return fired.filter((id) => id.startsWith(today) || id.startsWith(yesterdayKey)).slice(-40)
}

const NUDGES = [
  'A quick check-in on today’s goals.',
  'Two minutes now beats an excuse tonight.',
  'Still time to move the needle today.',
  'Your future self is watching this one.',
]

export interface NotificationCopy {
  title: string
  body: string
  tag: string
}

/** Message text for a slot, given the day's snapshot. */
export function buildCopy(snapshot: ReminderSnapshot, slot: DueSlot, seed = 0): NotificationCopy {
  const remaining = snapshot.pending.length
  const { due, done } = snapshot

  if (slot.kind === 'summary') {
    const pct = due === 0 ? 0 : Math.round((done / due) * 100)
    return {
      title: `Today: ${done}/${due} goals · ${pct}%`,
      body: remaining === 0
        ? 'Clean sweep. Every goal ticked off today.'
        : `Still open: ${snapshot.pending.slice(0, 3).join(', ')}${remaining > 3 ? ` +${remaining - 3} more` : ''}.`,
      tag: 'discipline-summary',
    }
  }

  if (due === 0) {
    return {
      title: 'Nothing scheduled today',
      body: 'Add a goal if you want something to aim at.',
      tag: 'discipline-reminder',
    }
  }

  if (remaining === 0) {
    return {
      title: 'All goals done 🎉',
      body: `${done}/${due} complete. Enjoy the rest of your day.`,
      tag: 'discipline-reminder',
    }
  }

  const preview = snapshot.pending.slice(0, 3).join(' · ')
  return {
    title: `${remaining} goal${remaining === 1 ? '' : 's'} left today`,
    body: `${preview}${remaining > 3 ? ` · +${remaining - 3} more` : ''}\n${NUDGES[seed % NUDGES.length]}`,
    tag: 'discipline-reminder',
  }
}

export function shouldSkip(snapshot: ReminderSnapshot, slot: DueSlot): boolean {
  if (slot.kind === 'summary') return false
  return snapshot.skipWhenDayComplete && snapshot.due > 0 && snapshot.pending.length === 0
}
