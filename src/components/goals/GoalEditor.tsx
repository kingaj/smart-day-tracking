import { useState } from 'react'
import type { Goal, Schedule } from '@/types'
import { CATEGORIES, GOAL_COLORS, GOAL_EMOJIS, categoryOf } from '@/lib/goals'
import { weekdayOrder, weekdayShort } from '@/lib/date'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'

interface Props {
  open: boolean
  goal: Goal | null
  weekStartsOn: 0 | 1
  onClose: () => void
  onSave: (draft: Partial<Goal> & { title: string }) => void
  onDelete?: (id: string) => void
  onArchive?: (id: string) => void
}

type Draft = {
  title: string
  note: string
  emoji: string
  category: string
  color: string
  kind: Schedule['kind']
  days: number[]
  target: number
}

function toDraft(goal: Goal | null): Draft {
  if (!goal) {
    return {
      title: '',
      note: '',
      emoji: '🎯',
      category: 'health',
      color: categoryOf('health').color,
      kind: 'daily',
      days: [1, 2, 3, 4, 5],
      target: 3,
    }
  }
  return {
    title: goal.title,
    note: goal.note,
    emoji: goal.emoji,
    category: goal.category,
    color: goal.color,
    kind: goal.schedule.kind,
    days: goal.schedule.kind === 'weekdays' ? goal.schedule.days : [1, 2, 3, 4, 5],
    target: goal.schedule.kind === 'timesPerWeek' ? goal.schedule.target : 3,
  }
}

export function GoalEditor({
  open,
  goal,
  weekStartsOn,
  onClose,
  onSave,
  onDelete,
  onArchive,
}: Props) {
  // App remounts this component every time the editor opens (via `key`), so the
  // draft is initialised once and never needs resetting in an effect.
  const [draft, setDraft] = useState<Draft>(() => toDraft(goal))
  const [error, setError] = useState('')

  const patch = (values: Partial<Draft>) => setDraft((current) => ({ ...current, ...values }))

  const schedule = (): Schedule => {
    if (draft.kind === 'weekdays') return { kind: 'weekdays', days: [...draft.days].sort() }
    if (draft.kind === 'timesPerWeek') return { kind: 'timesPerWeek', target: draft.target }
    return { kind: 'daily' }
  }

  const submit = () => {
    const title = draft.title.trim()
    if (!title) {
      setError('Give the goal a name.')
      return
    }
    if (draft.kind === 'weekdays' && draft.days.length === 0) {
      setError('Pick at least one day of the week.')
      return
    }
    onSave({
      ...(goal ? { id: goal.id, createdAt: goal.createdAt, startDate: goal.startDate, order: goal.order, archivedAt: goal.archivedAt } : {}),
      title,
      note: draft.note.trim(),
      emoji: draft.emoji,
      category: draft.category,
      color: draft.color,
      schedule: schedule(),
    })
    onClose()
  }

  return (
    <Modal
      open={open}
      title={goal ? 'Edit goal' : 'New goal'}
      description={goal ? 'Changes apply to past days too.' : 'Small and specific beats big and vague.'}
      onClose={onClose}
      footer={
        <>
          {goal && onArchive && (
            <Button
              variant="ghost"
              onClick={() => {
                onArchive(goal.id)
                onClose()
              }}
            >
              Archive
            </Button>
          )}
          {goal && onDelete && (
            <Button
              variant="ghost"
              className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
              onClick={() => {
                if (confirm(`Delete “${goal.title}” and its history? Archiving keeps the data.`)) {
                  onDelete(goal.id)
                  onClose()
                }
              }}
            >
              Delete
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit}>
            {goal ? 'Save changes' : 'Add goal'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <label className="mb-1.5 block text-xs font-semibold" htmlFor="goal-title">
            What are you committing to?
          </label>
          <input
            id="goal-title"
            data-autofocus
            className="field"
            placeholder="e.g. Walk 8,000 steps"
            value={draft.title}
            maxLength={80}
            onChange={(event) => patch({ title: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Enter') submit()
            }}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold" htmlFor="goal-note">
            Why it matters <span className="subtle font-normal">(optional)</span>
          </label>
          <input
            id="goal-note"
            className="field"
            placeholder="The reason you'll read on a bad day"
            value={draft.note}
            maxLength={140}
            onChange={(event) => patch({ note: event.target.value })}
          />
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold">Category</span>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => patch({ category: category.id, color: category.color })}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  draft.category === category.id
                    ? 'border-transparent text-white'
                    : 'border-[var(--border-strong)] hover:bg-[var(--surface-sunken)]'
                }`}
                style={draft.category === category.id ? { background: category.color } : undefined}
              >
                {category.emoji} {category.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <span className="mb-1.5 block text-xs font-semibold">Icon</span>
            <div className="grid grid-cols-10 gap-1">
              {GOAL_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => patch({ emoji })}
                  aria-label={`Use ${emoji}`}
                  className={`grid aspect-square place-items-center rounded-lg text-base transition-colors ${
                    draft.emoji === emoji
                      ? 'bg-[var(--surface-sunken)] ring-2 ring-emerald-500'
                      : 'hover:bg-[var(--surface-sunken)]'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-semibold">Colour</span>
            <div className="grid grid-cols-10 gap-1 sm:grid-cols-5">
              {GOAL_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => patch({ color })}
                  aria-label={`Use colour ${color}`}
                  className={`aspect-square rounded-lg transition-transform ${
                    draft.color === color ? 'ring-2 ring-offset-2 ring-offset-[var(--surface-raised)]' : ''
                  }`}
                  style={{ background: color, ...(draft.color === color ? { boxShadow: `0 0 0 2px ${color}` } : {}) }}
                />
              ))}
            </div>
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold">How often?</span>
          <div className="grid gap-1.5 sm:grid-cols-3">
            {([
              { kind: 'daily', label: 'Every day', hint: 'Non-negotiable' },
              { kind: 'weekdays', label: 'Specific days', hint: 'Pick the days' },
              { kind: 'timesPerWeek', label: 'X times a week', hint: 'Flexible' },
            ] as const).map((option) => (
              <button
                key={option.kind}
                type="button"
                onClick={() => patch({ kind: option.kind })}
                className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                  draft.kind === option.kind
                    ? 'border-emerald-500 bg-emerald-500/8'
                    : 'border-[var(--border-strong)] hover:bg-[var(--surface-sunken)]'
                }`}
              >
                <span className="block text-sm font-medium">{option.label}</span>
                <span className="subtle block text-[11px]">{option.hint}</span>
              </button>
            ))}
          </div>

          {draft.kind === 'weekdays' && (
            <div className="mt-3 flex gap-1.5">
              {weekdayOrder(weekStartsOn).map((day) => {
                const active = draft.days.includes(day)
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() =>
                      patch({
                        days: active ? draft.days.filter((d) => d !== day) : [...draft.days, day],
                      })
                    }
                    className={`h-9 flex-1 rounded-lg text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[var(--surface-sunken)] text-[var(--text-muted)] hover:bg-[var(--border)]'
                    }`}
                  >
                    {weekdayShort(day).slice(0, 2)}
                  </button>
                )
              })}
            </div>
          )}

          {draft.kind === 'timesPerWeek' && (
            <div className="mt-3 flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={7}
                value={draft.target}
                onChange={(event) => patch({ target: Number(event.target.value) })}
                className="flex-1 accent-emerald-600"
                aria-label="Times per week"
              />
              <span className="w-24 text-sm font-semibold tabular-nums">
                {draft.target}× / week
              </span>
            </div>
          )}
          {draft.kind === 'timesPerWeek' && (
            <p className="muted mt-2 text-xs">
              Flexible goals don’t count against your daily score — they’re measured across the week.
            </p>
          )}
        </div>

        {error && <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>}
      </div>
    </Modal>
  )
}
