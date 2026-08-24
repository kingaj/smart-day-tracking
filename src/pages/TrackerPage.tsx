import { useMemo, useState } from 'react'
import type { Goal, RangePreset } from '@/types'
import {
  addDaysKey,
  endOfMonth,
  fromKey,
  monthShort,
  rangeKeys,
  startOfMonth,
  startOfWeek,
  toKey,
  todayKey,
} from '@/lib/date'
import { aggregate } from '@/lib/stats'
import { downloadCsv } from '@/lib/storage'
import { useActiveGoals, useAppStore } from '@/store/useAppStore'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Segmented'
import { TrackerGrid } from '@/components/tracker/TrackerGrid'

interface Props {
  onAddGoal: () => void
  onEditGoal: (goal: Goal) => void
}

const PRESET_DAYS: Record<RangePreset, number> = { week: 7, twoWeeks: 14, month: 31 }

export function TrackerPage({ onAddGoal, onEditGoal }: Props) {
  const goals = useActiveGoals()
  const completions = useAppStore((s) => s.completions)
  const settings = useAppStore((s) => s.settings)
  const toggle = useAppStore((s) => s.toggle)
  const toggleAllForDay = useAppStore((s) => s.toggleAllForDay)

  const [preset, setPreset] = useState<RangePreset>('week')
  const [offset, setOffset] = useState(0)
  const [grouped, setGrouped] = useState(false)

  const { dates, label } = useMemo(() => {
    const today = fromKey(todayKey())
    if (preset === 'month') {
      const anchor = new Date(today.getFullYear(), today.getMonth() + offset, 1)
      const start = toKey(startOfMonth(anchor))
      const end = toKey(endOfMonth(anchor))
      return {
        dates: rangeKeys(start, end),
        label: `${monthShort(anchor.getMonth())} ${anchor.getFullYear()}`,
      }
    }
    const span = PRESET_DAYS[preset]
    const base = startOfWeek(today, settings.weekStartsOn)
    const start = toKey(new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset * span))
    const end = addDaysKey(start, span - 1)
    const startDate = fromKey(start)
    const endDate = fromKey(end)
    return {
      dates: rangeKeys(start, end),
      label:
        offset === 0
          ? preset === 'week'
            ? 'This week'
            : 'These two weeks'
          : `${startDate.getDate()} ${monthShort(startDate.getMonth())} – ${endDate.getDate()} ${monthShort(endDate.getMonth())}`,
    }
  }, [preset, offset, settings.weekStartsOn])

  const summary = useMemo(
    () => aggregate(goals, completions, dates, settings.successThreshold),
    [goals, completions, dates, settings.successThreshold],
  )

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => setOffset((o) => o - 1)} aria-label="Previous period">
            ‹
          </Button>
          <span className="min-w-[9rem] text-center text-sm font-semibold">{label}</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setOffset((o) => Math.min(0, o + 1))}
            disabled={offset >= 0}
            aria-label="Next period"
          >
            ›
          </Button>
          {offset !== 0 && (
            <Button size="sm" variant="ghost" onClick={() => setOffset(0)}>
              Today
            </Button>
          )}
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <Segmented
            ariaLabel="Date range"
            size="sm"
            value={preset}
            onChange={(value) => {
              setPreset(value)
              setOffset(0)
            }}
            options={[
              { value: 'week', label: 'Week' },
              { value: 'twoWeeks', label: '2 weeks' },
              { value: 'month', label: 'Month' },
            ]}
          />
          <Button size="sm" variant="secondary" onClick={() => setGrouped((g) => !g)}>
            {grouped ? 'Flat list' : 'Group by category'}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => downloadCsv(goals, completions, dates)}>
            Export CSV
          </Button>
          <Button size="sm" variant="primary" onClick={onAddGoal}>
            + Goal
          </Button>
        </div>
      </header>

      {goals.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-12 text-center">
          <span className="text-4xl">📋</span>
          <h2 className="text-base font-semibold">Your grid is empty</h2>
          <p className="muted max-w-sm text-sm">
            Add goals and they’ll appear down the left, with a tickable box for every day across the top.
          </p>
          <Button variant="primary" onClick={onAddGoal}>
            Add a goal
          </Button>
        </div>
      ) : (
        <>
          <TrackerGrid
            goals={goals}
            completions={completions}
            dates={dates}
            weekStartsOn={settings.weekStartsOn}
            groupByCategory={grouped}
            onToggle={toggle}
            onEditGoal={onEditGoal}
            onToggleDay={toggleAllForDay}
          />

          <div className="grid gap-3 sm:grid-cols-4">
            <Cell label="Completed" value={`${summary.done}/${summary.due}`} />
            <Cell label="Completion rate" value={`${Math.round(summary.rate * 100)}%`} />
            <Cell label="Perfect days" value={summary.perfectDays} />
            <Cell
              label={`Days above ${Math.round(settings.successThreshold * 100)}%`}
              value={`${summary.successDays}/${summary.trackedDays}`}
            />
          </div>

          <p className="subtle px-1 text-xs">
            Tip: click a date number in the header to tick or clear that whole day. Dashed boxes are days a
            goal isn’t scheduled — ticking them still counts as a bonus.
          </p>
        </>
      )}
    </div>
  )
}

function Cell({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card px-4 py-3">
      <p className="subtle text-[11px] font-semibold tracking-wider uppercase">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
    </div>
  )
}
