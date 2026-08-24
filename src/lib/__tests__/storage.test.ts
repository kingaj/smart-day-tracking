import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, emptyData, exportData, parseData, toCsv } from '../storage'

describe('backup round-trip', () => {
  it('restores what it exported', () => {
    const data = emptyData(true)
    data.completions = { '2026-08-24': { [data.goals[0].id]: true } }
    const restored = parseData(exportData(data))
    expect(restored?.goals).toHaveLength(data.goals.length)
    expect(restored?.completions['2026-08-24'][data.goals[0].id]).toBe(true)
  })

  it('rejects junk instead of wiping the app', () => {
    expect(parseData('not json')).toBeNull()
    expect(parseData('{"goals": "nope"}')?.goals).toEqual([])
  })

  it('fills in settings added by later versions', () => {
    const restored = parseData(JSON.stringify({ goals: [], settings: { theme: 'dark' } }))
    expect(restored?.settings.theme).toBe('dark')
    expect(restored?.settings.reminders.times).toEqual(DEFAULT_SETTINGS.reminders.times)
  })

  it('drops completion entries with impossible dates or falsy values', () => {
    const restored = parseData(
      JSON.stringify({ completions: { 'not-a-date': { a: true }, '2026-08-24': { a: false, b: true } } }),
    )
    expect(restored?.completions['not-a-date']).toBeUndefined()
    expect(restored?.completions['2026-08-24']).toEqual({ b: true })
  })

  it('escapes quotes when exporting CSV', () => {
    const data = emptyData(false)
    const goal = { ...emptyData(true).goals[0], title: 'Say "no" more' }
    const csv = toCsv([goal], { '2026-08-24': { [goal.id]: true } }, ['2026-08-24', '2026-08-25'])
    expect(csv.split('\n')[1]).toContain('"Say ""no"" more"')
    expect(csv.split('\n')[1].endsWith(',1,0')).toBe(true)
    expect(data.goals).toEqual([])
  })
})
