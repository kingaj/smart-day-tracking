interface Row {
  key: string
  label: string
  value: number
  caption?: string
  color?: string
}

interface Props {
  rows: Row[]
  emptyText?: string
}

/** Horizontal bars for weekday / category comparisons. */
export function BarList({ rows, emptyText = 'Not enough history yet.' }: Props) {
  if (rows.length === 0) return <p className="muted py-6 text-center text-sm">{emptyText}</p>
  const max = Math.max(...rows.map((r) => r.value), 0.0001)

  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.key} className="grid grid-cols-[minmax(88px,auto)_1fr_auto] items-center gap-3">
          <span className="truncate text-xs font-medium">{row.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-sunken)]">
            <span
              className="block h-full rounded-full transition-[width] duration-500"
              style={{
                width: `${Math.max(2, (row.value / max) * 100)}%`,
                background: row.color ?? 'var(--accent)',
              }}
            />
          </span>
          <span className="subtle w-16 text-right text-xs font-semibold tabular-nums">
            {Math.round(row.value * 100)}%
            {row.caption && <span className="block text-[10px] font-normal">{row.caption}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}
