import { describe, expect, it } from 'vitest'
import type { ReminderSnapshot } from '../reminder-core'
import { CATCH_UP_MINUTES, buildCopy, dueSlots, isMuted, pruneFired, shouldSkip } from '../reminder-core'

const base: ReminderSnapshot = {
  times: ['09:00', '14:00', '20:00'],
  days: [0, 1, 2, 3, 4, 5, 6],
  enabled: true,
  mutedIndefinitely: false,
  mutedUntil: null,
  skipWhenDayComplete: true,
  summaryTime: null,
  sound: false,
  date: '2026-08-24',
  due: 5,
  done: 2,
  pending: ['📚 Read 20 pages', '🏃 Move for 30 minutes', '💰 Track spending'],
  updatedAt: 0,
}

const at = (hour: number, minute = 0) => new Date(2026, 7, 24, hour, minute) // Monday

describe('reminder scheduling', () => {
  it('fires a slot once it is due', () => {
    expect(dueSlots(base, [], at(9, 1)).map((s) => s.id)).toEqual(['2026-08-24@09:00'])
  })

  it('does not fire before the time', () => {
    expect(dueSlots(base, [], at(8, 59))).toEqual([])
  })

  it('never fires the same slot twice', () => {
    expect(dueSlots(base, ['2026-08-24@09:00'], at(9, 10))).toEqual([])
  })

  it('gives up on slots that are long past, so a reopened tab is not spammed', () => {
    expect(dueSlots(base, [], at(9, CATCH_UP_MINUTES - 1))).toHaveLength(1)
    expect(dueSlots(base, [], at(9, CATCH_UP_MINUTES + 1))).toHaveLength(0)
  })

  it('fires only the most recent slot when several have passed', () => {
    // At 20:05 the 09:00 and 14:00 slots are far too old to replay.
    expect(dueSlots(base, [], at(20, 5)).map((s) => s.id)).toEqual(['2026-08-24@20:00'])
  })

  it('respects the days-of-week filter', () => {
    const weekdaysOnly = { ...base, days: [1, 2, 3, 4, 5] }
    expect(dueSlots(weekdaysOnly, [], at(9, 5))).toHaveLength(1)
    const sunday = new Date(2026, 7, 23, 9, 5)
    expect(dueSlots(weekdaysOnly, [], sunday)).toHaveLength(0)
  })

  it('ignores malformed times instead of throwing', () => {
    const broken = { ...base, times: ['nine o clock', '25:00', '09:00'] }
    expect(dueSlots(broken, [], at(9, 5))).toHaveLength(1)
  })

  it('adds the end-of-day summary as its own slot', () => {
    const withSummary = { ...base, summaryTime: '21:30' }
    expect(dueSlots(withSummary, [], at(21, 35)).map((s) => s.id)).toEqual([
      '2026-08-24@21:30#summary',
    ])
  })
})

describe('muting', () => {
  it('honours the master switch', () => {
    expect(isMuted({ ...base, enabled: false }, at(9))).toBe(true)
    expect(dueSlots({ ...base, enabled: false }, [], at(9, 5))).toEqual([])
  })

  it('honours mute-all', () => {
    expect(dueSlots({ ...base, mutedIndefinitely: true }, [], at(9, 5))).toEqual([])
  })

  it('honours a timed mute and releases it afterwards', () => {
    const until = new Date(2026, 7, 24, 12, 0).toISOString()
    expect(dueSlots({ ...base, mutedUntil: until }, [], at(9, 5))).toEqual([])
    expect(dueSlots({ ...base, mutedUntil: until }, [], at(14, 5))).toHaveLength(1)
  })
})

describe('skip and copy', () => {
  it('skips a reminder when the day is already finished', () => {
    const done = { ...base, done: 5, pending: [] }
    const slot = dueSlots(done, [], at(14, 5))[0]
    expect(shouldSkip(done, slot)).toBe(true)
    expect(shouldSkip({ ...done, skipWhenDayComplete: false }, slot)).toBe(false)
  })

  it('never skips the summary', () => {
    const done = { ...base, done: 5, pending: [], summaryTime: '21:30' }
    const slot = dueSlots(done, [], at(21, 35))[0]
    expect(shouldSkip(done, slot)).toBe(false)
  })

  it('names what is still outstanding', () => {
    const copy = buildCopy(base, { id: 'x', time: '14:00', kind: 'reminder' })
    expect(copy.title).toBe('3 goals left today')
    expect(copy.body).toContain('Read 20 pages')
  })

  it('celebrates a finished day', () => {
    const copy = buildCopy({ ...base, done: 5, pending: [] }, { id: 'x', time: '20:00', kind: 'reminder' })
    expect(copy.title).toContain('All goals done')
  })

  it('summarises the score at the end of the day', () => {
    const copy = buildCopy(base, { id: 'x', time: '21:30', kind: 'summary' })
    expect(copy.title).toBe('Today: 2/5 goals · 40%')
  })
})

describe('fired-slot bookkeeping', () => {
  it('keeps today and yesterday, drops the rest', () => {
    const kept = pruneFired(
      ['2026-08-24@09:00', '2026-08-23@20:00', '2026-08-01@09:00'],
      at(10),
    )
    expect(kept).toEqual(['2026-08-24@09:00', '2026-08-23@20:00'])
  })

  it('caps the list so it cannot grow forever', () => {
    const many = Array.from({ length: 80 }, (_, i) => `2026-08-24@${String(i % 24).padStart(2, '0')}:00`)
    expect(pruneFired(many, at(10))).toHaveLength(40)
  })
})
