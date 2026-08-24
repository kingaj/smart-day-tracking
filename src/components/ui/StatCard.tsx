import type { ReactNode } from 'react'

interface Props {
  label: string
  value: ReactNode
  hint?: string
  trend?: { value: number; suffix?: string } | null
  accent?: string
}

export function StatCard({ label, value, hint, trend, accent }: Props) {
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="subtle text-[11px] font-semibold tracking-wider uppercase">{label}</p>
        {trend && trend.value !== 0 && (
          <span
            className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
              trend.value > 0
                ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                : 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
            }`}
          >
            {trend.value > 0 ? '+' : ''}
            {trend.value}
            {trend.suffix ?? ''}
          </span>
        )}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums" style={accent ? { color: accent } : undefined}>
        {value}
      </p>
      {hint && <p className="muted mt-1 text-xs leading-relaxed">{hint}</p>}
    </div>
  )
}
