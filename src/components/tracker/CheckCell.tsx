import { memo } from 'react'

interface Props {
  done: boolean
  due: boolean
  future: boolean
  today: boolean
  color: string
  label: string
  onToggle: () => void
}

/**
 * One goal × one day. Rendered hundreds of times in a month view, so it is
 * memoised and deliberately free of expensive children.
 */
export const CheckCell = memo(function CheckCell({
  done,
  due,
  future,
  today,
  color,
  label,
  onToggle,
}: Props) {
  if (future) {
    return (
      <div
        className={`flex h-11 items-center justify-center ${today ? '' : 'opacity-60'}`}
        aria-hidden="true"
      >
        <span className="size-1.5 rounded-full bg-[var(--border-strong)]" />
      </div>
    )
  }

  return (
    <div className="flex h-11 items-center justify-center">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={label}
        onClick={onToggle}
        className="group grid size-8 place-items-center rounded-lg transition-transform active:scale-90"
      >
        <span
          className={`grid size-[26px] place-items-center rounded-[9px] border-2 transition-all ${
            done ? 'animate-pop border-transparent' : 'group-hover:border-[var(--text-subtle)]'
          }`}
          style={
            done
              ? { background: color, borderColor: color }
              : {
                  borderColor: due ? 'var(--border-strong)' : 'var(--border)',
                  borderStyle: due ? 'solid' : 'dashed',
                }
          }
        >
          {done && (
            <svg viewBox="0 0 20 20" className="size-4 text-white" aria-hidden="true">
              <path
                d="M4.5 10.5 8 14l7.5-8"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </span>
      </button>
    </div>
  )
})
