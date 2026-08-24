import { describe, expect, it } from 'vitest'
import type { Completions, Goal } from '@/types'
import { newGoal } from '../goals'
import { aggregate, dayStreak, goalStats, goalStreak, weekdayStats } from '../stats'
import { rangeKeys } from '../date'

const TODAY = '2026-08-24' // a Monday

const make = (over: Partial<Goal> & { title: string }): Goal =>
  newGoal({ startDate: '2026-08-17', ...over }, 0, '2026-08-17')

const ticks = (goal: Goal, dates: string[]): Completions =>
  Object.fromEntries(dates.map((d) => [d, { [goal.id]: true as const }]))

describe('streaks', () => {
  const daily = make({ title: 'Read' })

  it('counts consecutive hits up to today', () => {
    const done = ticks(daily, ['2026-08-21', '2026-08-22', '2026-08-23', TODAY])
    expect(goalStreak(daily, done, TODAY).current).toBe(4)
  })

  it('does not break the streak just because today is unticked', () => {
    const done = ticks(daily, ['2026-08-21', '2026-08-22', '2026-08-23'])
    const streak = goalStreak(daily, done, TODAY)
    expect(streak.current).toBe(3)
    expect(streak.longest).toBe(3)
  })

  it('breaks on a missed day and remembers the best run', () => {
    const done = ticks(daily, ['2026-08-17', '2026-08-18', '2026-08-19', '2026-08-23', TODAY])
    const streak = goalStreak(daily, done, TODAY)
    expect(streak.current).toBe(2)
    expect(streak.longest).toBe(3)
    expect(streak.lastBroken).toBe(3)
  })

  it('skips days the goal is not scheduled', () => {
    // Only Mondays: 17 and 24 August 2026.
    const mondays = make({ title: 'Weigh in', schedule: { kind: 'weekdays', days: [1] } })
    const done = ticks(mondays, ['2026-08-17', TODAY])
    expect(goalStreak(mondays, done, TODAY).current).toBe(2)
  })

  it('tracks whole-day streaks against the success threshold', () => {
    const a = make({ title: 'A' })
    const b = make({ title: 'B' })
    const completions: Completions = {}
    for (const date of ['2026-08-22', '2026-08-23', TODAY]) {
      completions[date] = { [a.id]: true, [b.id]: true }
    }
    completions['2026-08-21'] = { [a.id]: true } // 50% — below the bar
    expect(dayStreak([a, b], completions, 0.8, TODAY).current).toBe(3)
  })
})

describe('aggregates', () => {
  const a = make({ title: 'A' })
  const b = make({ title: 'B' })
  const days = rangeKeys('2026-08-18', TODAY)

  const completions: Completions = {
    '2026-08-18': { [a.id]: true, [b.id]: true },
    '2026-08-19': { [a.id]: true },
    '2026-08-20': { [a.id]: true, [b.id]: true },
    '2026-08-21': {},
    [TODAY]: { [a.id]: true },
  }

  it('sums completion across a window', () => {
    const result = aggregate([a, b], completions, days, 0.8)
    expect(result.due).toBe(14) // 7 days × 2 goals
    expect(result.done).toBe(6)
    expect(result.perfectDays).toBe(2)
    expect(result.trackedDays).toBe(7)
  })

  it('never counts future days', () => {
    const withFuture = rangeKeys('2026-08-18', '2026-09-30')
    expect(aggregate([a, b], completions, withFuture, 0.8).trackedDays).toBe(7)
  })

  it('reports per-goal rates and sparkline history', () => {
    const [statA, statB] = goalStats([a, b], completions, days)
    expect(statA.done).toBe(4)
    expect(statB.done).toBe(2)
    expect(statA.history).toHaveLength(days.length)
    expect(statA.rate).toBeCloseTo(4 / 7)
  })

  it('buckets performance by weekday', () => {
    const tuesday = weekdayStats([a, b], completions, days).find((w) => w.day === 2)
    expect(tuesday?.due).toBe(2)
    expect(tuesday?.done).toBe(2) // 18 Aug 2026 is the only Tuesday, both ticked
  })
})
