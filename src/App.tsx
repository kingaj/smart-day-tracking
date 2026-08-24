import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Goal } from '@/types'
import { todayKey } from '@/lib/date'
import { pendingToday } from '@/lib/stats'
import { scoreDay } from '@/lib/goals'
import type { ReminderSnapshot } from '@/lib/reminder-core'
import { ReminderEngine, notificationSupport, requestPermission } from '@/lib/notifications'
import { useActiveGoals, useAppStore } from '@/store/useAppStore'
import { AppShell } from '@/components/AppShell'
import type { Route } from '@/components/nav'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { ToastStack, type ToastMessage } from '@/components/ui/Toast'
import { GoalEditor } from '@/components/goals/GoalEditor'
import { TodayPage } from '@/pages/TodayPage'
import { TrackerPage } from '@/pages/TrackerPage'
import { AnalyticsPage } from '@/pages/AnalyticsPage'
import { GoalsPage } from '@/pages/GoalsPage'
import { SettingsPage } from '@/pages/SettingsPage'

const ROUTES: Route[] = ['today', 'tracker', 'analytics', 'goals', 'settings']

function routeFromHash(): Route {
  const hash = location.hash.replace('#/', '') as Route
  return ROUTES.includes(hash) ? hash : 'today'
}

export default function App() {
  const goals = useActiveGoals()
  const completions = useAppStore((s) => s.completions)
  const settings = useAppStore((s) => s.settings)
  const addGoal = useAppStore((s) => s.addGoal)
  const updateGoal = useAppStore((s) => s.updateGoal)
  const deleteGoal = useAppStore((s) => s.deleteGoal)
  const archiveGoal = useAppStore((s) => s.archiveGoal)
  const setSettings = useAppStore((s) => s.setSettings)
  const setReminders = useAppStore((s) => s.setReminders)

  const [route, setRoute] = useState<Route>(routeFromHash)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const [installEvent, setInstallEvent] = useState<Event | null>(null)
  const [welcomeOpen, setWelcomeOpen] = useState(!settings.onboardingDone)
  const [permission, setPermission] = useState(notificationSupport)

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    setToasts((current) => [...current.slice(-2), { id: Date.now() + Math.random(), text, tone }])
  }, [])

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  /* ---------- routing ---------- */
  const navigate = useCallback((next: Route) => {
    setRoute(next)
    location.hash = `#/${next}`
    window.scrollTo({ top: 0 })
  }, [])

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  /* ---------- theme ---------- */
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && media.matches)
      document.documentElement.classList.toggle('dark', dark)
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', dark ? '#0f172a' : '#ffffff')
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [settings.theme])

  /* ---------- reminders ---------- */
  const snapshot = useMemo<ReminderSnapshot>(() => {
    const today = todayKey()
    const score = scoreDay(goals, completions, today)
    const pending = pendingToday(goals, completions, today)
    return {
      times: settings.reminders.times,
      days: settings.reminders.days,
      enabled: settings.reminders.enabled,
      mutedIndefinitely: settings.reminders.mutedIndefinitely,
      mutedUntil: settings.reminders.mutedUntil,
      skipWhenDayComplete: settings.reminders.skipWhenDayComplete,
      summaryTime: settings.reminders.dailySummary ? settings.reminders.summaryTime : null,
      sound: settings.reminders.sound,
      date: today,
      due: score.due,
      done: score.done,
      pending: pending.map((goal) => `${goal.emoji} ${goal.title}`),
      // Stamped by syncSnapshot — reading the clock during render is not pure.
      updatedAt: 0,
    }
  }, [goals, completions, settings.reminders])

  const snapshotRef = useRef(snapshot)
  useEffect(() => {
    snapshotRef.current = snapshot
  }, [snapshot])

  useEffect(() => {
    const engine = new ReminderEngine(
      () => snapshotRef.current,
      () => undefined,
    )
    engine.start()
    return () => engine.stop()
  }, [])

  // The service worker tells us when the user hits "Snooze 1 hour" on a notification.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; until?: string } | undefined
      if (data?.type === 'SNOOZE' && data.until) {
        setReminders({ mutedUntil: data.until, mutedIndefinitely: false })
        notify('Reminders snoozed for an hour.')
      }
      if (data?.type === 'NOTIFICATION_OPENED') navigate('today')
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [setReminders, notify, navigate])

  useEffect(() => {
    const refresh = () => setPermission(notificationSupport())
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  /* ---------- install prompt ---------- */
  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setInstallEvent(event)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  const openEditor = useCallback((goal: Goal | null) => {
    setEditing(goal)
    setEditorOpen(true)
  }, [])

  /* ---------- keyboard shortcuts ---------- */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (event.key.toLowerCase() === 'n') {
        event.preventDefault()
        openEditor(null)
        return
      }
      const index = Number(event.key) - 1
      if (index >= 0 && index < ROUTES.length) navigate(ROUTES[index])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate, openEditor])

  const editGoalById = (goalId: string) => {
    const goal = goals.find((g) => g.id === goalId)
    if (goal) openEditor(goal)
  }

  const saveGoal = (draft: Partial<Goal> & { title: string }) => {
    if (editing) {
      updateGoal(editing.id, draft)
      notify('Goal updated.', 'success')
    } else {
      addGoal(draft)
      notify('Goal added. It shows up in today’s list right away.', 'success')
    }
  }

  const remindersOff =
    permission === 'default' && settings.reminders.enabled && settings.onboardingDone

  return (
    <>
      <AppShell
        route={route}
        onNavigate={navigate}
        headerRight={
          <div className="flex items-center gap-2">
            {installEvent && (
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  const prompt = installEvent as Event & { prompt?: () => Promise<void> }
                  await prompt.prompt?.()
                  setInstallEvent(null)
                }}
              >
                Install app
              </Button>
            )}
            <Button size="sm" variant="primary" onClick={() => openEditor(null)}>
              + Goal
            </Button>
          </div>
        }
        banner={
          <>
            {remindersOff && (
              <div className="no-print mx-4 mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/8 px-4 py-2.5 md:mx-6">
                <span className="flex-1 text-sm">
                  Reminders are set up but your browser hasn’t granted permission yet.
                </span>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={async () => {
                    const result = await requestPermission()
                    setPermission(result)
                    notify(
                      result === 'granted' ? 'Reminders are live.' : 'Permission not granted.',
                      result === 'granted' ? 'success' : 'error',
                    )
                  }}
                >
                  Allow notifications
                </Button>
              </div>
            )}
            {!settings.pinHintDismissed && (
              <div className="no-print mx-4 mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-2.5 md:mx-6">
                <span className="flex-1 text-sm">
                  📌 Pin this tab so it’s always open — right-click the tab and choose <b>Pin tab</b>.
                  Reminders only fire while it’s running.
                </span>
                <Button size="sm" variant="ghost" onClick={() => setSettings({ pinHintDismissed: true })}>
                  Got it
                </Button>
              </div>
            )}
          </>
        }
      >
        {route === 'today' && <TodayPage onAddGoal={() => openEditor(null)} onEditGoal={openEditor} />}
        {route === 'tracker' && <TrackerPage onAddGoal={() => openEditor(null)} onEditGoal={openEditor} />}
        {route === 'analytics' && <AnalyticsPage onSelectGoal={editGoalById} />}
        {route === 'goals' && <GoalsPage onAddGoal={() => openEditor(null)} onEditGoal={openEditor} />}
        {route === 'settings' && <SettingsPage notify={notify} />}
      </AppShell>

      <GoalEditor
        key={editorOpen ? (editing?.id ?? 'new') : 'closed'}
        open={editorOpen}
        goal={editing}
        weekStartsOn={settings.weekStartsOn}
        onClose={() => setEditorOpen(false)}
        onSave={saveGoal}
        onDelete={(id) => {
          deleteGoal(id)
          notify('Goal deleted.', 'success')
        }}
        onArchive={(id) => {
          archiveGoal(id)
          notify('Goal archived — its history is kept.', 'success')
        }}
      />

      <Modal
        open={welcomeOpen}
        title="Welcome to Discipline"
        description="Goals down the side, days across the top, one tick at a time."
        onClose={() => {
          setSettings({ onboardingDone: true })
          setWelcomeOpen(false)
        }}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setSettings({ onboardingDone: true })
                setWelcomeOpen(false)
              }}
            >
              Maybe later
            </Button>
            <Button
              variant="primary"
              onClick={async () => {
                const result = await requestPermission()
                setPermission(result)
                setSettings({ onboardingDone: true })
                setWelcomeOpen(false)
                notify(
                  result === 'granted'
                    ? 'Reminders on — 9 AM, 2 PM and 8 PM by default.'
                    : 'You can turn reminders on later in Settings.',
                  result === 'granted' ? 'success' : 'info',
                )
              }}
            >
              Turn on reminders
            </Button>
          </>
        }
      >
        <ul className="space-y-3 text-sm">
          <li className="flex gap-3">
            <span className="text-lg">🗓️</span>
            <span>
              <b>Tracker</b> is the grid you asked for — your goals on the left, every date across the top,
              a box for each day.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="text-lg">📊</span>
            <span>
              <b>Analytics</b> turns those ticks into streaks, completion rates, weekday patterns and a
              year-long heatmap.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="text-lg">🔔</span>
            <span>
              You’ll get <b>three reminders a day</b> — 9 AM, 2 PM and 8 PM. Change the times, pick the
              days, or mute everything in Settings.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="text-lg">📌</span>
            <span>
              Pin this tab (right-click → Pin tab) or install the app so the reminders keep working.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="text-lg">🔒</span>
            <span>
              Everything is stored in this browser. No account, no server, and it works with no internet.
            </span>
          </li>
        </ul>
        <p className="muted mt-4 text-xs">
          We’ve added seven starter goals so the grid isn’t empty — edit or delete them from the Goals tab.
        </p>
      </Modal>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  )
}
