import { useMemo, useState } from 'react'
import type { AnalyticsRange } from '@/types'
import { addDaysKey, lastNDays, todayKey, weekdayShort } from '@/lib/date'
import {
  aggregate,
  buildInsights,
  categoryStats,
  dayStreak,
  goalStats,
  monthlyStats,
  trend,
  weekdayStats,
} from '@/lib/stats'
import { useActiveGoals, useAppStore } from '@/store/useAppStore'
import { Segmented } from '@/components/ui/Segmented'
import { StatCard } from '@/components/ui/StatCard'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { TrendChart } from '@/components/analytics/TrendChart'
import { Heatmap } from '@/components/analytics/Heatmap'
import { BarList } from '@/components/analytics/BarList'
import { GoalTable } from '@/components/analytics/GoalTable'

interface Props {
  onSelectGoal: (goalId: string) => void
}

const RANGES: Array<{ value: AnalyticsRange; label: string }> = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
  { value: 365, label: '1 year' },
]

export function AnalyticsPage({ onSelectGoal }: Props) {
  const goals = useActiveGoals()
  const completions = useAppStore((s) => s.completions)
  const settings = useAppStore((s) => s.settings)
  const [range, setRange] = useState<AnalyticsRange>(30)

  const days = useMemo(() => lastNDays(range), [range])
  const previousDays = useMemo(
    () => lastNDays(range, addDaysKey(todayKey(), -range)),
    [range],
  )

  const current = useMemo(
    () => aggregate(goals, completions, days, settings.successThreshold),
    [goals, completions, days, settings.successThreshold],
  )
  const previous = useMemo(
    () => aggregate(goals, completions, previousDays, settings.successThreshold),
    [goals, completions, previousDays, settings.successThreshold],
  )
  const streak = useMemo(
    () => dayStreak(goals, completions, settings.successThreshold),
    [goals, completions, settings.successThreshold],
  )
  const points = useMemo(() => trend(goals, completions, days), [goals, completions, days])
  const perGoal = useMemo(() => goalStats(goals, completions, days), [goals, completions, days])
  const weekdays = useMemo(() => weekdayStats(goals, completions, days), [goals, completions, days])
  const categories = useMemo(() => categoryStats(goals, completions, days), [goals, completions, days])
  const months = useMemo(
    () => monthlyStats(goals, completions, lastNDays(365)),
    [goals, completions],
  )
  const insights = useMemo(
    () => buildInsights(goals, completions, settings.successThreshold),
    [goals, completions, settings.successThreshold],
  )

  const delta = previous.due === 0 ? 0 : Math.round((current.rate - previous.rate) * 100)

  if (goals.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-3 p-12 text-center">
        <span className="text-4xl">📊</span>
        <h2 className="text-base font-semibold">Nothing to analyse yet</h2>
        <p className="muted max-w-sm text-sm">
          Add a few goals and tick them for a week — the charts fill in automatically.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">Analytics</h1>
        <Segmented ariaLabel="Analytics range" value={range} onChange={setRange} options={RANGES} size="sm" />
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Completion rate"
          value={`${Math.round(current.rate * 100)}%`}
          hint={`${current.done} of ${current.due} scheduled goals`}
          trend={{ value: delta, suffix: 'pt' }}
        />
        <StatCard
          label="Current streak"
          value={`${streak.current} ${streak.current === 1 ? 'day' : 'days'}`}
          hint={`Longest run: ${streak.longest} days`}
        />
        <StatCard
          label="Perfect days"
          value={current.perfectDays}
          hint={`Out of ${current.trackedDays} tracked days`}
        />
        <StatCard
          label={`Above ${Math.round(settings.successThreshold * 100)}%`}
          value={current.successDays}
          hint="Days that cleared your success bar"
        />
      </section>

      {insights.length > 0 && (
        <section className="grid gap-3 md:grid-cols-2">
          {insights.slice(0, 4).map((insight) => (
            <article
              key={insight.title}
              className="card flex gap-3 p-4"
              style={{
                borderLeft: `3px solid ${
                  insight.tone === 'good' ? '#10b981' : insight.tone === 'warn' ? '#f43f5e' : '#3b82f6'
                }`,
              }}
            >
              <span className="text-lg" aria-hidden="true">
                {insight.tone === 'good' ? '✅' : insight.tone === 'warn' ? '⚠️' : '💡'}
              </span>
              <div>
                <h3 className="text-sm font-semibold">{insight.title}</h3>
                <p className="muted mt-0.5 text-xs leading-relaxed">{insight.detail}</p>
              </div>
            </article>
          ))}
        </section>
      )}

      <section className="card p-5">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold">Daily completion rate</h2>
          <span className="subtle text-xs">
            Dashed line = your {Math.round(settings.successThreshold * 100)}% success bar
          </span>
        </div>
        <TrendChart points={points} threshold={settings.successThreshold} />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 text-sm font-semibold">Best and worst days of the week</h2>
          <BarList
            rows={weekdays
              .filter((w) => w.due > 0)
              .map((w) => ({
                key: String(w.day),
                label: weekdayShort(w.day),
                value: w.rate,
                caption: `${w.done}/${w.due}`,
              }))}
          />
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-sm font-semibold">Areas of your life</h2>
          <BarList
            rows={categories
              .filter((c) => c.due > 0)
              .map((c) => ({
                key: c.id,
                label: `${c.emoji} ${c.label}`,
                value: c.rate,
                caption: `${c.done}/${c.due}`,
                color: c.color,
              }))}
          />
        </section>
      </div>

      <section className="card p-5">
        <h2 className="mb-3 text-sm font-semibold">Every goal, ranked</h2>
        <GoalTable stats={perGoal} weekStartsOn={settings.weekStartsOn} onSelect={onSelectGoal} />
      </section>

      <section className="card p-5">
        <h2 className="mb-1 text-sm font-semibold">Year at a glance</h2>
        <p className="muted mb-4 text-xs">Every square is a day. Darker means more of that day’s goals were ticked.</p>
        <Heatmap
          goals={goals}
          completions={completions}
          days={lastNDays(365)}
          weekStartsOn={settings.weekStartsOn}
        />
      </section>

      {months.length > 1 && (
        <section className="card p-5">
          <h2 className="mb-3 text-sm font-semibold">Month by month</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-sm">
              <thead>
                <tr className="subtle border-b border-[var(--border)] text-left text-[11px] tracking-wider uppercase">
                  <th className="py-2 pr-3 font-semibold">Month</th>
                  <th className="px-3 py-2 text-right font-semibold">Completed</th>
                  <th className="px-3 py-2 text-right font-semibold">Rate</th>
                  <th className="py-2 pl-3 text-right font-semibold">Perfect days</th>
                </tr>
              </thead>
              <tbody>
                {[...months].reverse().map((month) => (
                  <tr key={month.key} className="border-b border-[var(--border)] last:border-b-0">
                    <td className="py-2.5 pr-3 font-medium">{month.label}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {month.done}
                      <span className="subtle">/{month.due}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--surface-sunken)]">
                          <span
                            className="block h-full rounded-full bg-emerald-500"
                            style={{ width: `${Math.round(month.rate * 100)}%` }}
                          />
                        </span>
                        <span className="w-9 text-right font-semibold tabular-nums">
                          {Math.round(month.rate * 100)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 pl-3 text-right tabular-nums">{month.perfectDays}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="card flex flex-wrap items-center justify-around gap-6 p-6">
        <ProgressRing value={current.rate} size={112} sublabel={`${range}d rate`} />
        <ProgressRing
          value={current.trackedDays === 0 ? 0 : current.perfectDays / current.trackedDays}
          size={112}
          sublabel="perfect"
          color="#8b5cf6"
        />
        <ProgressRing
          value={current.trackedDays === 0 ? 0 : current.successDays / current.trackedDays}
          size={112}
          sublabel="on target"
          color="#3b82f6"
        />
      </section>
    </div>
  )
}
