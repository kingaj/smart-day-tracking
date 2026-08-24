import { useMemo } from 'react'
import type { Goal } from '@/types'
import { formatLong, todayKey } from '@/lib/date'
import { categoryOf, isDone, scoreDay, tickableGoals, weeklyProgress } from '@/lib/goals'
import { dayStreak, goalStreak } from '@/lib/stats'
import { useActiveGoals, useAppStore } from '@/store/useAppStore'
import { Button } from '@/components/ui/Button'
import { ProgressRing } from '@/components/ui/ProgressRing'

interface Props {
  onAddGoal: () => void
  onEditGoal: (goal: Goal) => void
}

export function TodayPage({ onAddGoal, onEditGoal }: Props) {
  const goals = useActiveGoals()
  const completions = useAppStore((s) => s.completions)
  const settings = useAppStore((s) => s.settings)
  const toggle = useAppStore((s) => s.toggle)

  const today = todayKey()
  const score = useMemo(() => scoreDay(goals, completions, today), [goals, completions, today])
  const streak = useMemo(
    () => dayStreak(goals, completions, settings.successThreshold),
    [goals, completions, settings.successThreshold],
  )
  const list = useMemo(() => tickableGoals(goals, today), [goals, today])

  const done = list.filter((g) => isDone(completions, today, g.id))
  const open = list.filter((g) => !isDone(completions, today, g.id))
  const rate = score.rate ?? 0

  const headline =
    score.due === 0
      ? 'Nothing scheduled today'
      : open.length === 0
        ? 'Everything done. Clean sweep.'
        : rate >= settings.successThreshold
          ? 'You’ve cleared the bar for today.'
          : `${open.length} left to go.`

  return (
    <div className="space-y-5">
      <section className="card flex flex-wrap items-center gap-5 p-5">
        <ProgressRing value={rate} size={104} sublabel="today" />
        <div className="min-w-0 flex-1">
          <p className="subtle text-[11px] font-semibold tracking-wider uppercase">
            {formatLong(today)}
          </p>
          <h1 className="mt-1 text-xl font-semibold">{headline}</h1>
          <p className="muted mt-1 text-sm">
            {score.done} of {score.due} scheduled goals ticked
            {streak.current > 0 && (
              <>
                {' · '}
                <span className="font-semibold text-orange-500">🔥 {streak.current}-day streak</span>
              </>
            )}
          </p>
        </div>
        <Button variant="primary" onClick={onAddGoal}>
          + New goal
        </Button>
      </section>

      {list.length === 0 ? (
        <section className="card flex flex-col items-center gap-3 p-10 text-center">
          <span className="text-4xl">🎯</span>
          <h2 className="text-base font-semibold">No goals scheduled for today</h2>
          <p className="muted max-w-sm text-sm">
            Start with two or three things you can genuinely do every day. You can always add more once
            they stick.
          </p>
          <Button variant="primary" onClick={onAddGoal}>
            Add your first goal
          </Button>
        </section>
      ) : (
        <section className="space-y-2.5">
          {open.length > 0 && (
            <h2 className="subtle px-1 text-[11px] font-semibold tracking-wider uppercase">
              To do · {open.length}
            </h2>
          )}
          {open.map((goal) => (
            <GoalRow key={goal.id} goal={goal} done={false} onToggle={() => toggle(goal.id, today)} onEdit={() => onEditGoal(goal)} />
          ))}

          {done.length > 0 && (
            <h2 className="subtle px-1 pt-3 text-[11px] font-semibold tracking-wider uppercase">
              Done · {done.length}
            </h2>
          )}
          {done.map((goal) => (
            <GoalRow key={goal.id} goal={goal} done onToggle={() => toggle(goal.id, today)} onEdit={() => onEditGoal(goal)} />
          ))}
        </section>
      )}
    </div>
  )
}

function GoalRow({
  goal,
  done,
  onToggle,
  onEdit,
}: {
  goal: Goal
  done: boolean
  onToggle: () => void
  onEdit: () => void
}) {
  const completions = useAppStore((s) => s.completions)
  const weekStartsOn = useAppStore((s) => s.settings.weekStartsOn)
  const streak = goalStreak(goal, completions)
  const weekly =
    goal.schedule.kind === 'timesPerWeek'
      ? weeklyProgress(goal, completions, todayKey(), weekStartsOn)
      : null

  return (
    <div
      className={`card flex items-center gap-3 p-3 transition-opacity ${done ? 'opacity-65' : ''}`}
      style={{ borderLeft: `3px solid ${done ? goal.color : 'transparent'}` }}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`${done ? 'Untick' : 'Tick'} ${goal.title}`}
        onClick={onToggle}
        className="grid size-11 shrink-0 place-items-center rounded-xl transition-transform active:scale-90"
      >
        <span
          className={`grid size-7 place-items-center rounded-[10px] border-2 transition-all ${done ? 'animate-pop' : ''}`}
          style={
            done
              ? { background: goal.color, borderColor: goal.color }
              : { borderColor: 'var(--border-strong)' }
          }
        >
          {done && (
            <svg viewBox="0 0 20 20" className="size-4 text-white" aria-hidden="true">
              <path d="M4.5 10.5 8 14l7.5-8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </span>
      </button>

      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
        <span className={`block truncate font-medium ${done ? 'line-through decoration-2' : ''}`}>
          {goal.emoji} {goal.title}
        </span>
        <span className="subtle mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px]">
          <span>{categoryOf(goal.category).label}</span>
          {streak.current > 0 && <span className="font-semibold text-orange-500">🔥 {streak.current}</span>}
          {weekly && (
            <span className="tabular-nums">
              {weekly.done}/{weekly.target} this week
            </span>
          )}
          {goal.note && <span className="truncate italic">“{goal.note}”</span>}
        </span>
      </button>
    </div>
  )
}
