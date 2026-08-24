import type { ReactNode } from 'react'
import { NAV, type Route } from './nav'

interface Props {
  route: Route
  onNavigate: (route: Route) => void
  headerRight?: ReactNode
  banner?: ReactNode
  children: ReactNode
}

export function AppShell({ route, onNavigate, headerRight, banner, children }: Props) {
  return (
    <div className="min-h-dvh md:flex">
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface-raised)] px-3 py-5 md:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <span className="grid size-9 place-items-center rounded-xl bg-emerald-500/15 text-lg">🎯</span>
          <div>
            <p className="text-sm leading-tight font-semibold">Discipline</p>
            <p className="subtle text-[11px] leading-tight">Daily goal tracker</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={route === item.id ? 'page' : undefined}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                route === item.id
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--text)]'
              }`}
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <p className="subtle px-3 text-[11px] leading-relaxed">
          Press <kbd className="rounded bg-[var(--surface-sunken)] px-1">N</kbd> for a new goal,{' '}
          <kbd className="rounded bg-[var(--surface-sunken)] px-1">1–5</kbd> to switch tabs.
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile header */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-raised)]/95 px-4 py-3 backdrop-blur md:hidden">
          <div className="flex items-center gap-2">
            <span className="text-lg">🎯</span>
            <span className="text-sm font-semibold">Discipline</span>
          </div>
          {headerRight}
        </header>

        <div className="no-print hidden justify-end px-6 pt-5 md:flex">{headerRight}</div>

        {banner}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-24 md:px-6 md:pb-10">{children}</main>

        {/* Mobile tab bar */}
        <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--border)] bg-[var(--surface-raised)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={route === item.id ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors ${
                route === item.id ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-subtle)]'
              }`}
            >
              <span className="text-base" aria-hidden="true">
                {item.icon}
              </span>
              {item.label}
            </button>
          ))}
        </nav>
      </div>
    </div>
  )
}
