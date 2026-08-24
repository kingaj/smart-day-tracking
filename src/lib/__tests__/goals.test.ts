import { describe, expect, it } from 'vitest'
import type { Completions, Goal } from '@/types'
import { describeSchedule, isDueOn, newGoal, scoreDay, weeklyProgress } from '../goals'

const make = (over: Partial<Goal> & { title: string }): Goal =>
  newGoal({ startDate: '2026-01-01', ...over }, 0, '2026-01-01')

describe('scheduling', () => {
  const daily = make({ title: 'Read', schedule: { kind: 'daily' } })
  // 2026-08-24 is a Monday, 2026-08-29 a Saturday.
  const weekdays = make({ title: 'Gym', schedule: { kind: 'weekdays', days: [1, 3, 5] } })
  const flexible = make({ title: 'Call', schedule: { kind: 'timesPerWeek', target: 3 } })

  it('never schedules a goal before it existed', () => {
    const late = make({ title: 'New', startDate: '2026-08-24' })
    expect(isDueOn(late, '2026-08-23')).toBe(false)
    expect(isDueOn(late, '2026-08-24')).toBe(true)
  })

  it('stops scheduling after the archive date', () => {
    const archived = make({ title: 'Old', archivedAt: '2026-08-20' })
    expect(isDueOn(archived, '2026-08-20')).toBe(true)
    expect(isDueOn(archived, '2026-08-21')).toBe(false)
  })

  it('honours specific weekdays', () => {
    expect(isDueOn(weekdays, '2026-08-24')).toBe(true) // Monday
    expect(isDueOn(weekdays, '2026-08-25')).toBe(false) // Tuesday
    expect(isDueOn(daily, '2026-08-25')).toBe(true)
  })

  it('keeps flexible goals out of the daily score', () => {
    const completions: Completions = { '2026-08-24': { [daily.id]: true } }
    const score = scoreDay([daily, weekdays, flexible], completions, '2026-08-24')
    expect(score.due).toBe(2) // daily + Monday gym, not the weekly goal
    expect(score.done).toBe(1)
    expect(score.rate).toBe(0.5)
  })

  it('reports a null rate for days with nothing scheduled', () => {
    expect(scoreDay([weekdays], {}, '2026-08-25').rate).toBeNull()
  })

  it('counts ticks outside the schedule as extras, not failures', () => {
    const completions: Completions = { '2026-08-25': { [weekdays.id]: true } }
    const score = scoreDay([weekdays], completions, '2026-08-25')
    expect(score.due).toBe(0)
    expect(score.extras).toBe(1)
  })

  it('measures weekly goals across the whole week', () => {
    const completions: Completions = {
      '2026-08-24': { [flexible.id]: true },
      '2026-08-27': { [flexible.id]: true },
      '2026-08-31': { [flexible.id]: true }, // next week
    }
    expect(weeklyProgress(flexible, completions, '2026-08-26', 1)).toEqual({ done: 2, target: 3 })
  })

  it('describes schedules in plain language', () => {
    expect(describeSchedule({ kind: 'daily' }, 1)).toBe('Every day')
    expect(describeSchedule({ kind: 'weekdays', days: [1, 2, 3, 4, 5] }, 1)).toBe('Weekdays')
    expect(describeSchedule({ kind: 'weekdays', days: [0, 6] }, 1)).toBe('Weekends')
    expect(describeSchedule({ kind: 'timesPerWeek', target: 4 }, 1)).toBe('4× per week')
  })
})
