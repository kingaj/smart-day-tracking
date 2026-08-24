import { useMemo } from 'react'
import type { Completions, DateKey, Goal } from '@/types'
import { fromKey, monthShort, startOfWeek, toKey, todayKey, weekdayLetter } from '@/lib/date'
import { scoreDay } from '@/lib/goals'

interface Props {
  goals: Goal[]
  completions: Completions
  days: DateKey[]
  weekStartsOn: 0 | 1
}

function shade(rate: number | null): string {
  if (rate === null) return 'var(--border)'
  if (rate === 0) return 'color-mix(in srgb, var(--border-strong) 60%, transparent)'
  if (rate < 0.34) return 'color-mix(in srgb, var(--accent) 25%, transparent)'
  if (rate < 0.67) return 'color-mix(in srgb, var(--accent) 50%, transparent)'
  if (rate < 1) return 'color-mix(in srgb, var(--accent) 75%, transparent)'
  return 'var(--accent)'
}

/** GitHub-style year view: one column per week, one square per day. */
export function Heatmap({ goals, completions, days, weekStartsOn }: Props) {
  const weeks = useMemo(() => {
    if (days.length === 0) return []
    const first = startOfWeek(fromKey(days[0]), weekStartsOn)
    const last = fromKey(days[days.length - 1])
    const columns: Array<{ key: string; cells: Array<{ date: DateKey; rate: number | null; inRange: boolean }> }> = []
    const cursor = new Date(first)
    const today = todayKey()

    while (cursor <= last) {
      const cells = []
      for (let i = 0; i < 7; i++) {
        const date = toKey(new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + i))
        const inRange = date >= days[0] && date <= days[days.length - 1] && date <= today
        cells.push({
          date,
          rate: inRange ? scoreDay(goals, completions, date).rate : null,
          inRange,
        })
      }
      columns.push({ key: toKey(cursor), cells })
      cursor.setDate(cursor.getDate() + 7)
    }
    return columns
  }, [goals, completions, days, weekStartsOn])

  if (weeks.length === 0) return null

  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex min-w-max gap-[3px]">
        <div className="mt-[15px] flex flex-col gap-[3px] pr-1">
          {Array.from({ length: 7 }, (_, i) => (i + weekStartsOn) % 7).map((day, index) => (
            <span
              key={day}
              className="subtle h-[11px] text-[9px] leading-[11px]"
              style={{ visibility: index % 2 === 0 ? 'visible' : 'hidden' }}
            >
              {weekdayLetter(day)}
            </span>
          ))}
        </div>
        {weeks.map((week, weekIndex) => {
          const firstOfMonth = week.cells.find((c) => fromKey(c.date).getDate() <= 7)
          const showLabel = firstOfMonth && (weekIndex === 0 || fromKey(week.cells[0].date).getDate() <= 7)
          return (
            <div key={week.key} className="flex flex-col gap-[3px]">
              <span className="subtle h-3 text-[9px] leading-3">
                {showLabel ? monthShort(fromKey(firstOfMonth.date).getMonth()) : ''}
              </span>
              {week.cells.map((cell) => (
                <span
                  key={cell.date}
                  title={
                    cell.inRange
                      ? `${cell.date} · ${cell.rate === null ? 'nothing scheduled' : `${Math.round(cell.rate * 100)}%`}`
                      : cell.date
                  }
                  className="size-[11px] rounded-[3px]"
                  style={{
                    background: cell.inRange ? shade(cell.rate) : 'transparent',
                    opacity: cell.inRange ? 1 : 0.25,
                  }}
                />
              ))}
            </div>
          )
        })}
      </div>
      <div className="subtle mt-3 flex items-center gap-1.5 text-[10px]">
        <span>Less</span>
        {[null, 0, 0.3, 0.6, 0.9, 1].map((rate, i) => (
          <span key={i} className="size-[11px] rounded-[3px]" style={{ background: shade(rate) }} />
        ))}
        <span>More</span>
      </div>
    </div>
  )
}
