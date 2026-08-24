import { useEffect } from 'react'

export interface ToastMessage {
  id: number
  text: string
  tone: 'info' | 'success' | 'error'
}

interface Props {
  toasts: ToastMessage[]
  onDismiss: (id: number) => void
}

const TONES: Record<ToastMessage['tone'], string> = {
  info: 'border-[var(--border-strong)]',
  success: 'border-emerald-500/60',
  error: 'border-rose-500/60',
}

export function ToastStack({ toasts, onDismiss }: Props) {
  useEffect(() => {
    if (toasts.length === 0) return
    const timers = toasts.map((toast) =>
      setTimeout(() => onDismiss(toast.id), toast.tone === 'error' ? 6000 : 3200),
    )
    return () => timers.forEach(clearTimeout)
  }, [toasts, onDismiss])

  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          onClick={() => onDismiss(toast.id)}
          className={`card animate-rise pointer-events-auto max-w-md border-l-4 px-4 py-2.5 text-left text-sm ${TONES[toast.tone]}`}
        >
          {toast.text}
        </button>
      ))}
    </div>
  )
}
