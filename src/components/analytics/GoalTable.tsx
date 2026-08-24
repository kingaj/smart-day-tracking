import type { GoalStat } from '@/lib/stats'
import { Sparkline } from '@/components/ui/Sparkline'
import { describeSchedule } from '@/lib/goals'

interface Props {
  stats: GoalStat[]
  weekStartsOn: 0 | 1
  onSelect: (goalId: string) => void
}

export function GoalTable({ stats, weekStartsOn, onSelect }: Props) {
  if (stats.length === 0) {
    return <p className="muted py-6 text-center text-sm">Add a goal to start seeing per-goal numbers.</p>
  }

  const sorted = [...stats].sort((a, b) => b.rate - a.rate)

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] text-sm">
        <thead>
          <tr className="subtle border-b border-[var(--border)] text-left text-[11px] tracking-wider uppercase">
            <th className="py-2 pr-3 font-semibold">Goal</th>
            <th className="px-3 py-2 font-semibold">Trend</th>
            <th className="px-3 py-2 text-right font-semibold">Done</th>
            <th className="px-3 py-2 text-right font-semibold">Rate</th>
            <th className="py-2 pl-3 text-right font-semibold">Streak</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((stat) => (
            <tr
              key={stat.goal.id}
              className="border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--surface-sunken)]"
            >
              <td className="py-2.5 pr-3">
                <button type="button" onClick={() => onSelect(stat.goal.id)} className="flex items-center gap-2.5 text-left">
                  <span
                    className="grid size-7 shrink-0 place-items-center rounded-lg text-sm"
                    style={{ background: `${stat.goal.color}1f` }}
                  >
                    {stat.goal.emoji}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{stat.goal.title}</span>
                    <span className="subtle block text-[11px]">
                      {describeSchedule(stat.goal.schedule, weekStartsOn)}
                    </span>
                  </span>
                </button>
              </td>
              <td className="px-3 py-2.5">
                <Sparkline values={stat.history.slice(-30)} color={stat.goal.color} />
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">
                {stat.done}
                <span className="subtle">/{stat.due}</span>
              </td>
              <td className="px-3 py-2.5 text-right">
                <span
                  className={`rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums ${
                    stat.rate >= 0.8
                      ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                      : stat.rate >= 0.5
                        ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                        : 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {Math.round(stat.rate * 100)}%
                </span>
              </td>
              <td className="py-2.5 pl-3 text-right tabular-nums">
                {stat.streak.current > 0 ? (
                  <span className="font-semibold text-orange-500">🔥 {stat.streak.current}</span>
                ) : (
                  <span className="subtle">—</span>
                )}
                <span className="subtle block text-[10px]">best {stat.streak.longest}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
