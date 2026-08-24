import type { DateKey } from '@/types'

const pad = (n: number) => String(n).padStart(2, '0')

/** Local-time date key. Never use `toISOString()` here — it shifts by timezone. */
export function toKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayKey(): DateKey {
  return toKey(new Date())
}

export function addDays(d: Date, n: number): Date {
  const copy = new Date(d)
  copy.setDate(copy.getDate() + n)
  return copy
}

export function addDaysKey(key: DateKey, n: number): DateKey {
  return toKey(addDays(fromKey(key), n))
}

export function startOfWeek(d: Date, weekStartsOn: 0 | 1): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const diff = (copy.getDay() - weekStartsOn + 7) % 7
  copy.setDate(copy.getDate() - diff)
  return copy
}

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

export function endOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0)
}

export function daysBetween(a: DateKey, b: DateKey): number {
  const ms = fromKey(b).getTime() - fromKey(a).getTime()
  return Math.round(ms / 86_400_000)
}

export function rangeKeys(start: DateKey, end: DateKey): DateKey[] {
  const out: DateKey[] = []
  const total = daysBetween(start, end)
  for (let i = 0; i <= total; i++) out.push(addDaysKey(start, i))
  return out
}

/** The last `count` days, ending today (inclusive). */
export function lastNDays(count: number, end: DateKey = todayKey()): DateKey[] {
  return rangeKeys(addDaysKey(end, -(count - 1)), end)
}

export function isFuture(key: DateKey): boolean {
  return key > todayKey()
}

export function isToday(key: DateKey): boolean {
  return key === todayKey()
}

export function isWeekend(key: DateKey): boolean {
  const day = fromKey(key).getDay()
  return day === 0 || day === 6
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const WEEKDAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

export const weekdayShort = (day: number) => WEEKDAY_SHORT[day]
export const weekdayLetter = (day: number) => WEEKDAY_LETTER[day]
export const monthShort = (month: number) => MONTH_SHORT[month]

export function formatDay(key: DateKey): string {
  const d = fromKey(key)
  return `${weekdayShort(d.getDay())} ${d.getDate()} ${monthShort(d.getMonth())}`
}

export function formatLong(key: DateKey): string {
  const d = fromKey(key)
  return `${weekdayShort(d.getDay())}, ${d.getDate()} ${monthShort(d.getMonth())} ${d.getFullYear()}`
}

/** Ordered weekday numbers for a week that starts on `weekStartsOn`. */
export function weekdayOrder(weekStartsOn: 0 | 1): number[] {
  return Array.from({ length: 7 }, (_, i) => (i + weekStartsOn) % 7)
}

/** `HH:mm` → minutes since midnight. Returns null for malformed input. */
export function parseTime(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (h < 0 || h > 23 || m < 0 || m > 59) return null
  return h * 60 + m
}

export function formatTime12(hhmm: string): string {
  const mins = parseTime(hhmm)
  if (mins === null) return hhmm
  const h24 = Math.floor(mins / 60)
  const m = mins % 60
  const suffix = h24 < 12 ? 'AM' : 'PM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${h12}:${pad(m)} ${suffix}`
}

export function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.round(diff / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}
