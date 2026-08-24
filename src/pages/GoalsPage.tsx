import { useMemo } from 'react'
import type { Goal } from '@/types'
import { formatLong, lastNDays } from '@/lib/date'
import { categoryOf, describeSchedule } from '@/lib/goals'
import { goalStats } from '@/lib/stats'
import { useActiveGoals, useAppStore, useArchivedGoals } from '@/store/useAppStore'
import { Button } from '@/components/ui/Button'
import { Sparkline } from '@/components/ui/Sparkline'

interface Props {
  onAddGoal: () => void
  onEditGoal: (goal: Goal) => void
}

export function GoalsPage({ onAddGoal, onEditGoal }: Props) {
  const active = useActiveGoals()
  const archived = useArchivedGoals()
  const completions = useAppStore((s) => s.completions)
  const settings = useAppStore((s) => s.settings)
  const moveGoal = useAppStore((s) => s.moveGoal)
  const restoreGoal = useAppStore((s) => s.restoreGoal)
  const deleteGoal = useAppStore((s) => s.deleteGoal)

  const stats = useMemo(
    () => new Map(goalStats(active, completions, lastNDays(30)).map((s) => [s.goal.id, s])),
    [active, completions],
  )

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Your goals</h1>
          <p className="muted text-sm">
            {active.length} active{archived.length > 0 && ` · ${archived.length} archived`}
          </p>
        </div>
        <Button variant="primary" onClick={onAddGoal}>
          + New goal
        </Button>
      </header>

      {active.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-12 text-center">
          <span className="text-4xl">✨</span>
          <h2 className="text-base font-semibold">No active goals</h2>
          <p className="muted max-w-sm text-sm">
            Two or three daily goals is a good start. Discipline compounds; ambition alone doesn’t.
          </p>
          <Button variant="primary" onClick={onAddGoal}>
            Add a goal
          </Button>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {active.map((goal, index) => {
            const stat = stats.get(goal.id)
            return (
              <li key={goal.id} className="card flex items-center gap-3 p-3.5">
                <div className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => moveGoal(goal.id, -1)}
                    disabled={index === 0}
                    aria-label={`Move ${goal.title} up`}
                    className="subtle px-1 text-xs leading-none hover:text-[var(--text)] disabled:opacity-25"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    onClick={() => moveGoal(goal.id, 1)}
                    disabled={index === active.length - 1}
                    aria-label={`Move ${goal.title} down`}
                    className="subtle px-1 text-xs leading-none hover:text-[var(--text)] disabled:opacity-25"
                  >
                    ▼
                  </button>
                </div>

                <span
                  className="grid size-10 shrink-0 place-items-center rounded-xl text-lg"
                  style={{ background: `${goal.color}1f` }}
                >
                  {goal.emoji}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{goal.title}</p>
                  <p className="subtle flex flex-wrap items-center gap-x-2 text-xs">
                    <span>{categoryOf(goal.category).label}</span>
                    <span>·</span>
                    <span>{describeSchedule(goal.schedule, settings.weekStartsOn)}</span>
                    {stat && stat.due > 0 && (
                      <>
                        <span>·</span>
                        <span className="tabular-nums">{Math.round(stat.rate * 100)}% in 30d</span>
                      </>
                    )}
                    {stat && stat.streak.current > 0 && (
                      <span className="font-semibold text-orange-500">🔥 {stat.streak.current}</span>
                    )}
                  </p>
                </div>

                {stat && (
                  <div className="hidden sm:block">
                    <Sparkline values={stat.history.slice(-30)} color={goal.color} />
                  </div>
                )}

                <Button size="sm" variant="secondary" onClick={() => onEditGoal(goal)}>
                  Edit
                </Button>
              </li>
            )
          })}
        </ul>
      )}

      {archived.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="subtle px-1 text-[11px] font-semibold tracking-wider uppercase">Archived</h2>
          {archived.map((goal) => (
            <div key={goal.id} className="card flex items-center gap-3 p-3.5 opacity-70">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--surface-sunken)] text-base">
                {goal.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{goal.title}</p>
                <p className="subtle text-xs">
                  Archived {goal.archivedAt ? formatLong(goal.archivedAt) : ''} — history kept
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => restoreGoal(goal.id)}>
                Restore
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-rose-600 dark:text-rose-400"
                onClick={() => {
                  if (confirm(`Permanently delete “${goal.title}” and all of its history?`)) {
                    deleteGoal(goal.id)
                  }
                }}
              >
                Delete
              </Button>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
