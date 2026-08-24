import type { Completions, DateKey, Goal } from '@/types'
import { addDaysKey, fromKey, lastNDays, todayKey } from './date'
import { categoryOf, isDone, isDueOn, scheduledGoals, scoreDay } from './goals'

export interface StreakInfo {
  current: number
  longest: number
  /** Length of the run that ended most recently, for "you had a 12-day run" copy. */
  lastBroken: number
}

const EMPTY_STREAK: StreakInfo = { current: 0, longest: 0, lastBroken: 0 }

/**
 * Consecutive days a goal was hit, counting only days it was actually due.
 * Today is forgiving: an unticked *today* pauses the streak instead of ending it.
 */
export function goalStreak(goal: Goal, completions: Completions, today = todayKey()): StreakInfo {
  const start = goal.startDate
  if (start > today) return EMPTY_STREAK

  let current = 0
  let longest = 0
  let run = 0
  let lastBroken = 0
  let sawBreak = false

  for (let key = start; key <= today; key = addDaysKey(key, 1)) {
    if (!isDueOn(goal, key)) continue
    if (isDone(completions, key, goal.id)) {
      run++
      if (run > longest) longest = run
    } else if (key === today) {
      // Grace period — the day isn't over yet.
      break
    } else {
      if (run > 0) {
        lastBroken = run
        sawBreak = true
      }
      run = 0
    }
  }
  current = run
  return { current, longest, lastBroken: sawBreak ? lastBroken : 0 }
}

/** Consecutive days where the overall score met the success threshold. */
export function dayStreak(
  goals: Goal[],
  completions: Completions,
  threshold: number,
  today = todayKey(),
): StreakInfo {
  const starts = goals.map((g) => g.startDate).sort()
  const start = starts[0]
  if (!start || start > today) return EMPTY_STREAK

  let longest = 0
  let run = 0
  let lastBroken = 0
  let sawBreak = false

  for (let key = start; key <= today; key = addDaysKey(key, 1)) {
    const score = scoreDay(goals, completions, key)
    if (score.rate === null) continue
    if (score.rate >= threshold) {
      run++
      if (run > longest) longest = run
    } else if (key === today) {
      break
    } else {
      if (run > 0) {
        lastBroken = run
        sawBreak = true
      }
      run = 0
    }
  }
  return { current: run, longest, lastBroken: sawBreak ? lastBroken : 0 }
}

export interface GoalStat {
  goal: Goal
  due: number
  done: number
  rate: number
  streak: StreakInfo
  /** One value per day in the requested window, for sparklines. */
  history: (0 | 1 | null)[]
}

export function goalStats(
  goals: Goal[],
  completions: Completions,
  days: DateKey[],
): GoalStat[] {
  return goals.map((goal) => {
    let due = 0
    let done = 0
    const history: (0 | 1 | null)[] = []
    for (const key of days) {
      if (!isDueOn(goal, key) || key > todayKey()) {
        history.push(null)
        continue
      }
      due++
      const hit = isDone(completions, key, goal.id)
      if (hit) done++
      history.push(hit ? 1 : 0)
    }
    return {
      goal,
      due,
      done,
      rate: due === 0 ? 0 : done / due,
      streak: goalStreak(goal, completions),
      history,
    }
  })
}

export interface TrendPoint {
  date: DateKey
  rate: number
  due: number
  done: number
}

export function trend(goals: Goal[], completions: Completions, days: DateKey[]): TrendPoint[] {
  const today = todayKey()
  return days
    .filter((d) => d <= today)
    .map((date) => {
      const score = scoreDay(goals, completions, date)
      return { date, rate: score.rate ?? 0, due: score.due, done: score.done }
    })
}

export interface Aggregate {
  due: number
  done: number
  rate: number
  perfectDays: number
  trackedDays: number
  successDays: number
}

export function aggregate(
  goals: Goal[],
  completions: Completions,
  days: DateKey[],
  threshold: number,
): Aggregate {
  const today = todayKey()
  let due = 0
  let done = 0
  let perfectDays = 0
  let trackedDays = 0
  let successDays = 0
  for (const key of days) {
    if (key > today) continue
    const score = scoreDay(goals, completions, key)
    if (score.rate === null) continue
    trackedDays++
    due += score.due
    done += score.done
    if (score.rate === 1) perfectDays++
    if (score.rate >= threshold) successDays++
  }
  return { due, done, rate: due === 0 ? 0 : done / due, perfectDays, trackedDays, successDays }
}

export interface WeekdayStat {
  day: number
  due: number
  done: number
  rate: number
}

export function weekdayStats(
  goals: Goal[],
  completions: Completions,
  days: DateKey[],
): WeekdayStat[] {
  const buckets: WeekdayStat[] = Array.from({ length: 7 }, (_, day) => ({
    day, due: 0, done: 0, rate: 0,
  }))
  const today = todayKey()
  for (const key of days) {
    if (key > today) continue
    const score = scoreDay(goals, completions, key)
    if (score.rate === null) continue
    const bucket = buckets[fromKey(key).getDay()]
    bucket.due += score.due
    bucket.done += score.done
  }
  for (const bucket of buckets) bucket.rate = bucket.due === 0 ? 0 : bucket.done / bucket.due
  return buckets
}

export interface CategoryStat {
  id: string
  label: string
  emoji: string
  color: string
  due: number
  done: number
  rate: number
  goals: number
}

export function categoryStats(
  goals: Goal[],
  completions: Completions,
  days: DateKey[],
): CategoryStat[] {
  const map = new Map<string, CategoryStat>()
  const today = todayKey()
  for (const goal of goals) {
    const cat = categoryOf(goal.category)
    let entry = map.get(cat.id)
    if (!entry) {
      entry = { id: cat.id, label: cat.label, emoji: cat.emoji, color: cat.color, due: 0, done: 0, rate: 0, goals: 0 }
      map.set(cat.id, entry)
    }
    entry.goals++
    for (const key of days) {
      if (key > today || !isDueOn(goal, key)) continue
      entry.due++
      if (isDone(completions, key, goal.id)) entry.done++
    }
  }
  const list = [...map.values()]
  for (const entry of list) entry.rate = entry.due === 0 ? 0 : entry.done / entry.due
  return list.sort((a, b) => b.rate - a.rate)
}

export interface MonthStat {
  key: string
  label: string
  due: number
  done: number
  rate: number
  perfectDays: number
}

export function monthlyStats(
  goals: Goal[],
  completions: Completions,
  days: DateKey[],
): MonthStat[] {
  const months = new Map<string, MonthStat>()
  const today = todayKey()
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  for (const key of days) {
    if (key > today) continue
    const score = scoreDay(goals, completions, key)
    if (score.rate === null) continue
    const monthKey = key.slice(0, 7)
    let entry = months.get(monthKey)
    if (!entry) {
      const d = fromKey(key)
      entry = {
        key: monthKey,
        label: `${names[d.getMonth()]} ${d.getFullYear()}`,
        due: 0, done: 0, rate: 0, perfectDays: 0,
      }
      months.set(monthKey, entry)
    }
    entry.due += score.due
    entry.done += score.done
    if (score.rate === 1) entry.perfectDays++
  }
  const list = [...months.values()]
  for (const entry of list) entry.rate = entry.due === 0 ? 0 : entry.done / entry.due
  return list.sort((a, b) => a.key.localeCompare(b.key))
}

/** Goals due today that have not been ticked yet. */
export function pendingToday(
  goals: Goal[],
  completions: Completions,
  today = todayKey(),
): Goal[] {
  return scheduledGoals(goals, today).filter((g) => !isDone(completions, today, g.id))
}

export interface Insight {
  tone: 'good' | 'warn' | 'info'
  title: string
  detail: string
}

/** Plain-language takeaways derived from the numbers above. */
export function buildInsights(
  goals: Goal[],
  completions: Completions,
  threshold: number,
): Insight[] {
  const insights: Insight[] = []
  if (goals.length === 0) return insights

  const last30 = lastNDays(30)
  const last7 = lastNDays(7)
  const prev7 = lastNDays(7, addDaysKey(todayKey(), -7))
  const now = aggregate(goals, completions, last7, threshold)
  const before = aggregate(goals, completions, prev7, threshold)

  if (now.due > 0 && before.due > 0) {
    const delta = Math.round((now.rate - before.rate) * 100)
    if (delta >= 5) {
      insights.push({
        tone: 'good',
        title: `Up ${delta} points this week`,
        detail: `You completed ${Math.round(now.rate * 100)}% of your goals in the last 7 days, against ${Math.round(before.rate * 100)}% the week before.`,
      })
    } else if (delta <= -5) {
      insights.push({
        tone: 'warn',
        title: `Down ${Math.abs(delta)} points this week`,
        detail: `Last 7 days: ${Math.round(now.rate * 100)}%. The week before: ${Math.round(before.rate * 100)}%. Worth a look at what changed.`,
      })
    }
  }

  const stats = goalStats(goals, completions, last30).filter((s) => s.due >= 3)
  if (stats.length > 1) {
    const sorted = [...stats].sort((a, b) => b.rate - a.rate)
    const best = sorted[0]
    const worst = sorted[sorted.length - 1]
    if (best.rate >= 0.8) {
      insights.push({
        tone: 'good',
        title: `${best.goal.emoji} ${best.goal.title} is your anchor`,
        detail: `${Math.round(best.rate * 100)}% over the last 30 days — the most reliable habit you have.`,
      })
    }
    if (worst.rate < 0.5) {
      insights.push({
        tone: 'warn',
        title: `${worst.goal.emoji} ${worst.goal.title} keeps slipping`,
        detail: `Only ${Math.round(worst.rate * 100)}% in 30 days. Try shrinking it, or move it to ${Math.max(2, Math.round(worst.rate * 7))}× per week so it stops breaking your score.`,
      })
    }
  }

  const weekdays = weekdayStats(goals, completions, last30).filter((w) => w.due >= 3)
  if (weekdays.length >= 4) {
    const names = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']
    const sorted = [...weekdays].sort((a, b) => a.rate - b.rate)
    const weakest = sorted[0]
    const strongest = sorted[sorted.length - 1]
    if (strongest.rate - weakest.rate > 0.2) {
      insights.push({
        tone: 'info',
        title: `${names[weakest.day]} are your weak spot`,
        detail: `${Math.round(weakest.rate * 100)}% on ${names[weakest.day].toLowerCase()} versus ${Math.round(strongest.rate * 100)}% on ${names[strongest.day].toLowerCase()}. Consider a lighter plan that day.`,
      })
    }
  }

  const streak = dayStreak(goals, completions, threshold)
  if (streak.current >= 3) {
    insights.push({
      tone: 'good',
      title: `${streak.current}-day streak running`,
      detail: streak.longest > streak.current
        ? `Your record is ${streak.longest} days. ${streak.longest - streak.current} to go.`
        : 'This is your longest run yet. Keep it alive.',
    })
  } else if (streak.lastBroken >= 5) {
    insights.push({
      tone: 'info',
      title: `You had a ${streak.lastBroken}-day run`,
      detail: 'One missed day is data, not failure. Start the next run today.',
    })
  }

  const month = aggregate(goals, completions, last30, threshold)
  if (month.trackedDays >= 7) {
    insights.push({
      tone: 'info',
      title: `${month.done} of ${month.due} goals in 30 days`,
      detail: `${month.perfectDays} perfect ${month.perfectDays === 1 ? 'day' : 'days'} and ${month.successDays} day${month.successDays === 1 ? '' : 's'} above your ${Math.round(threshold * 100)}% bar.`,
    })
  }

  return insights
}
