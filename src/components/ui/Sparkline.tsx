interface Props {
  /** 1 = hit, 0 = missed, null = not scheduled. */
  values: (0 | 1 | null)[]
  color: string
  width?: number
  height?: number
}

export function Sparkline({ values, color, width = 120, height = 24 }: Props) {
  if (values.length === 0) return null
  const step = width / values.length
  const barWidth = Math.max(1.5, step - 1.5)

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Recent history">
      {values.map((value, index) => {
        const x = index * step
        if (value === null) {
          return (
            <rect
              key={index}
              x={x}
              y={height / 2 - 1}
              width={barWidth}
              height={2}
              rx={1}
              fill="var(--border)"
            />
          )
        }
        const barHeight = value === 1 ? height : height * 0.32
        return (
          <rect
            key={index}
            x={x}
            y={height - barHeight}
            width={barWidth}
            height={barHeight}
            rx={1.5}
            fill={value === 1 ? color : 'var(--border-strong)'}
            opacity={value === 1 ? 1 : 0.7}
          />
        )
      })}
    </svg>
  )
}
