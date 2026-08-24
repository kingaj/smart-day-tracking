import { useEffect, useMemo, useRef } from 'react'
import type { Completions, DateKey, Goal } from '@/types'
import { formatLong, fromKey, isFuture, isToday, monthShort, weekdayLetter } from '@/lib/date'
import { categoryOf, isDueOn, scoreDay, weeklyProgress } from '@/lib/goals'
import { goalStreak } from '@/lib/stats'
import { CheckCell } from './CheckCell'

interface Props {
  goals: Goal[]
  completions: Completions
  dates: DateKey[]
  weekStartsOn: 0 | 1
  groupByCategory: boolean
  onToggle: (goalId: string, date: DateKey) => void
  onEditGoal: (goal: Goal) => void
  onToggleDay: (date: DateKey, done: boolean) => void
}

const LABEL_WIDTH = 'clamp(180px, 42vw, 300px)'

export function TrackerGrid({
  goals,
  completions,
  dates,
  weekStartsOn,
  groupByCategory,
  onToggle,
  onEditGoal,
  onToggleDay,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const todayCol = useRef<HTMLDivElement>(null)

  // Keep today in view whenever the visible window changes.
  useEffect(() => {
    const node = todayCol.current
    const box = scroller.current
    if (!node || !box) return
    const left = node.offsetLeft - box.clientWidth / 2
    box.scrollTo({ left: Math.max(0, left), behavior: 'smooth' })
  }, [dates])

  const columns = `[label] ${LABEL_WIDTH} repeat(${dates.length}, minmax(40px, 1fr))`

  const groups = useMemo(() => {
    if (!groupByCategory) return [{ id: 'all', label: '', goals }]
    const map = new Map<string, Goal[]>()
    for (const goal of goals) {
      const list = map.get(goal.category) ?? []
      list.push(goal)
      map.set(goal.category, list)
    }
    return [...map.entries()].map(([id, list]) => ({
      id,
      label: `${categoryOf(id).emoji}  ${categoryOf(id).label}`,
      goals: list,
    }))
  }, [goals, groupByCategory])

  const dayScores = useMemo(
    () => dates.map((date) => scoreDay(goals, completions, date)),
    [dates, goals, completions],
  )

  return (
    <div className="card overflow-hidden">
      <div ref={scroller} className="overflow-x-auto">
        <div className="min-w-max">
          {/* Date header */}
          <div
            className="sticky top-0 z-20 grid border-b border-[var(--border)] bg-[var(--surface-raised)]"
            style={{ gridTemplateColumns: columns }}
          >
            <div className="sticky left-0 z-30 flex items-end bg-[var(--surface-raised)] px-4 py-2.5">
              <span className="subtle text-[11px] font-semibold tracking-wider uppercase">Goal</span>
            </div>
            {dates.map((date, index) => {
              const d = fromKey(date)
              const today = isToday(date)
              const first = d.getDate() === 1
              return (
                <div
                  key={date}
                  ref={today ? todayCol : undefined}
                  className={`flex flex-col items-center justify-end gap-0.5 px-0.5 py-2 ${
                    today ? 'bg-emerald-500/10' : ''
                  }`}
                >
                  {first && (
                    <span className="subtle text-[9px] font-bold tracking-wide uppercase">
                      {monthShort(d.getMonth())}
                    </span>
                  )}
                  <span
                    className={`text-[10px] font-medium ${today ? 'text-emerald-600 dark:text-emerald-400' : 'subtle'}`}
                  >
                    {weekdayLetter(d.getDay())}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleDay(date, dayScores[index].rate !== 1)}
                    title={`${formatLong(date)} — tick or clear the whole day`}
                    disabled={isFuture(date)}
                    className={`grid size-7 place-items-center rounded-full text-xs font-semibold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      today
                        ? 'bg-emerald-600 text-white'
                        : 'text-[var(--text)] hover:bg-[var(--surface-sunken)]'
                    }`}
                  >
                    {d.getDate()}
                  </button>
                </div>
              )
            })}
          </div>

          {/* Goal rows */}
          {groups.map((group) => (
            <div key={group.id}>
              {group.label && (
                <div
                  className="sticky left-0 z-10 flex items-center gap-2 border-b border-[var(--border)] bg-[var(--surface-sunken)] px-4 py-1.5"
                  style={{ width: LABEL_WIDTH }}
                >
                  <span className="subtle text-[11px] font-semibold tracking-wide uppercase">
                    {group.label}
                  </span>
                </div>
              )}
              {group.goals.map((goal) => {
                const streak = goalStreak(goal, completions)
                const weekly =
                  goal.schedule.kind === 'timesPerWeek'
                    ? weeklyProgress(goal, completions, dates[dates.length - 1], weekStartsOn)
                    : null
                return (
                  <div
                    key={goal.id}
                    className="grid border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--surface-sunken)]/60"
                    style={{ gridTemplateColumns: columns }}
                  >
                    <div className="sticky left-0 z-10 flex items-center gap-2.5 bg-[var(--surface-raised)] px-4 py-2">
                      <span
                        className="grid size-7 shrink-0 place-items-center rounded-lg text-sm"
                        style={{ background: `${goal.color}1f` }}
                      >
                        {goal.emoji}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditGoal(goal)}
                        className="min-w-0 flex-1 text-left"
                        title="Edit this goal"
                      >
                        <span className="block truncate text-sm font-medium">{goal.title}</span>
                        <span className="subtle flex items-center gap-1.5 text-[11px]">
                          {streak.current > 0 && (
                            <span className="font-semibold text-orange-500">🔥 {streak.current}</span>
                          )}
                          {weekly && (
                            <span className="tabular-nums">
                              {weekly.done}/{weekly.target} this week
                            </span>
                          )}
                          {!weekly && streak.current === 0 && streak.longest > 0 && (
                            <span>best {streak.longest}d</span>
                          )}
                        </span>
                      </button>
                    </div>
                    {dates.map((date) => (
                      <CheckCell
                        key={date}
                        done={completions[date]?.[goal.id] === true}
                        due={isDueOn(goal, date)}
                        future={isFuture(date)}
                        today={isToday(date)}
                        color={goal.color}
                        label={`${goal.title} on ${formatLong(date)}`}
                        onToggle={() => onToggle(goal.id, date)}
                      />
                    ))}
                  </div>
                )
              })}
            </div>
          ))}

          {/* Daily totals */}
          <div
            className="grid border-t-2 border-[var(--border-strong)] bg-[var(--surface-sunken)]"
            style={{ gridTemplateColumns: columns }}
          >
            <div className="sticky left-0 z-10 flex items-center bg-[var(--surface-sunken)] px-4 py-2">
              <span className="subtle text-[11px] font-semibold tracking-wider uppercase">
                Daily score
              </span>
            </div>
            {dates.map((date, index) => {
              const score = dayScores[index]
              const future = isFuture(date)
              const pct = score.rate === null ? null : Math.round(score.rate * 100)
              return (
                <div key={date} className="flex flex-col items-center justify-center gap-1 py-2">
                  <div className="h-8 w-1.5 overflow-hidden rounded-full bg-[var(--border)]">
                    {!future && score.rate !== null && (
                      <div
                        className="w-full rounded-full bg-emerald-500 transition-[height]"
                        style={{ height: `${Math.round(score.rate * 100)}%`, marginTop: `${100 - Math.round(score.rate * 100)}%` }}
                      />
                    )}
                  </div>
                  <span className="subtle text-[10px] font-medium tabular-nums">
                    {future || pct === null ? '–' : `${score.done}/${score.due}`}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
