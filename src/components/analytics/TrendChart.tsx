import { useMemo, useState } from 'react'
import type { TrendPoint } from '@/lib/stats'
import { formatDay } from '@/lib/date'

interface Props {
  points: TrendPoint[]
  threshold: number
}

const W = 720
const H = 200
const PAD = { top: 12, right: 8, bottom: 22, left: 30 }

/** Smoothed completion-rate line with an area fill and a hover readout. */
export function TrendChart({ points, threshold }: Props) {
  const [hover, setHover] = useState<number | null>(null)

  const geometry = useMemo(() => {
    if (points.length === 0) return null
    const innerW = W - PAD.left - PAD.right
    const innerH = H - PAD.top - PAD.bottom
    const step = points.length === 1 ? 0 : innerW / (points.length - 1)
    const coords = points.map((point, index) => ({
      x: PAD.left + index * step,
      y: PAD.top + innerH * (1 - point.rate),
      point,
    }))

    const line = coords
      .map((c, i) => {
        if (i === 0) return `M ${c.x} ${c.y}`
        const prev = coords[i - 1]
        const cx = (prev.x + c.x) / 2
        return `C ${cx} ${prev.y} ${cx} ${c.y} ${c.x} ${c.y}`
      })
      .join(' ')

    const area = `${line} L ${coords[coords.length - 1].x} ${PAD.top + innerH} L ${coords[0].x} ${PAD.top + innerH} Z`
    return { coords, line, area, innerH, step }
  }, [points])

  if (!geometry) {
    return <p className="muted py-12 text-center text-sm">No history to chart yet.</p>
  }

  const thresholdY = PAD.top + geometry.innerH * (1 - threshold)
  const active = hover === null ? null : geometry.coords[hover]

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Daily completion rate over time"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          const x = ((event.clientX - rect.left) / rect.width) * W
          const index = geometry.step === 0
            ? 0
            : Math.round((x - PAD.left) / geometry.step)
          setHover(Math.max(0, Math.min(points.length - 1, index)))
        }}
      >
        <defs>
          <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
          const y = PAD.top + geometry.innerH * (1 - tick)
          return (
            <g key={tick}>
              <line x1={PAD.left} y1={y} x2={W - PAD.right} y2={y} stroke="var(--border)" strokeWidth="1" />
              <text x={PAD.left - 6} y={y + 3.5} textAnchor="end" fontSize="9" fill="var(--text-subtle)">
                {tick * 100}
              </text>
            </g>
          )
        })}

        <line
          x1={PAD.left}
          y1={thresholdY}
          x2={W - PAD.right}
          y2={thresholdY}
          stroke="var(--accent)"
          strokeWidth="1"
          strokeDasharray="4 4"
          opacity="0.6"
        />

        <path d={geometry.area} fill="url(#trend-fill)" />
        <path d={geometry.line} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />

        {points.length <= 45 &&
          geometry.coords.map((c, i) => (
            <circle
              key={c.point.date}
              cx={c.x}
              cy={c.y}
              r={hover === i ? 4.5 : 2.5}
              fill="var(--surface-raised)"
              stroke="var(--accent)"
              strokeWidth="2"
            />
          ))}

        {active && (
          <line
            x1={active.x}
            y1={PAD.top}
            x2={active.x}
            y2={PAD.top + geometry.innerH}
            stroke="var(--text-subtle)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        )}

        {[0, Math.floor(points.length / 2), points.length - 1]
          .filter((i, index, arr) => arr.indexOf(i) === index && geometry.coords[i])
          .map((i) => (
            <text
              key={i}
              x={geometry.coords[i].x}
              y={H - 6}
              textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}
              fontSize="9"
              fill="var(--text-subtle)"
            >
              {formatDay(points[i].date)}
            </text>
          ))}
      </svg>

      {active && (
        <div
          className="card pointer-events-none absolute top-0 px-3 py-1.5 text-xs whitespace-nowrap"
          style={{ left: `calc(${(active.x / W) * 100}% - 60px)` }}
        >
          <p className="font-semibold">{formatDay(active.point.date)}</p>
          <p className="muted tabular-nums">
            {active.point.done}/{active.point.due} · {Math.round(active.point.rate * 100)}%
          </p>
        </div>
      )}
    </div>
  )
}
