import { describe, expect, it } from 'vitest'
import {
  addDaysKey,
  daysBetween,
  formatTime12,
  lastNDays,
  parseTime,
  rangeKeys,
  startOfWeek,
  toKey,
  weekdayOrder,
} from '../date'

describe('date keys', () => {
  it('formats local dates without timezone drift', () => {
    // 1 Jan at 00:30 local must stay 1 Jan, which toISOString() would break east of UTC.
    expect(toKey(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01')
    expect(toKey(new Date(2026, 11, 31, 23, 45))).toBe('2026-12-31')
  })

  it('walks across month and year boundaries', () => {
    expect(addDaysKey('2026-02-28', 1)).toBe('2026-03-01')
    expect(addDaysKey('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDaysKey('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDaysKey('2026-01-01', -1)).toBe('2025-12-31')
  })

  it('survives a daylight-saving transition', () => {
    // Europe/London springs forward on 29 Mar 2026; a naive +24h would skip a day.
    expect(rangeKeys('2026-03-28', '2026-03-31')).toEqual([
      '2026-03-28',
      '2026-03-29',
      '2026-03-30',
      '2026-03-31',
    ])
    expect(daysBetween('2026-03-28', '2026-03-31')).toBe(3)
  })

  it('builds inclusive ranges', () => {
    expect(rangeKeys('2026-01-01', '2026-01-01')).toEqual(['2026-01-01'])
    expect(lastNDays(3, '2026-05-10')).toEqual(['2026-05-08', '2026-05-09', '2026-05-10'])
  })

  it('starts weeks on the configured day', () => {
    const wednesday = new Date(2026, 7, 26)
    expect(toKey(startOfWeek(wednesday, 1))).toBe('2026-08-24')
    expect(toKey(startOfWeek(wednesday, 0))).toBe('2026-08-23')
    expect(weekdayOrder(1)).toEqual([1, 2, 3, 4, 5, 6, 0])
    expect(weekdayOrder(0)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  it('parses and formats times', () => {
    expect(parseTime('09:00')).toBe(540)
    expect(parseTime('23:59')).toBe(1439)
    expect(parseTime('24:00')).toBeNull()
    expect(parseTime('9am')).toBeNull()
    expect(formatTime12('00:05')).toBe('12:05 AM')
    expect(formatTime12('12:00')).toBe('12:00 PM')
    expect(formatTime12('20:30')).toBe('8:30 PM')
  })
})
