interface Props {
  value: number
  size?: number
  stroke?: number
  label?: string
  sublabel?: string
  color?: string
}

export function ProgressRing({
  value,
  size = 92,
  stroke = 9,
  label,
  sublabel,
  color = 'var(--accent)',
}: Props) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(1, value))
  const offset = circumference * (1 - clamped)

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 420ms cubic-bezier(0.4,0,0.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-semibold tabular-nums" style={{ fontSize: size / 4.6 }}>
          {label ?? `${Math.round(clamped * 100)}%`}
        </span>
        {sublabel && <span className="subtle text-[10px] font-medium tracking-wide uppercase">{sublabel}</span>}
      </div>
    </div>
  )
}
