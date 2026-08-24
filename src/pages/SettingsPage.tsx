import { useRef, useState } from 'react'
import type { ThemeMode } from '@/types'
import { formatTime12, lastNDays, parseTime, weekdayOrder, weekdayShort } from '@/lib/date'
import { useNow } from '@/lib/useNow'
import { downloadBackup, downloadCsv } from '@/lib/storage'
import {
  enablePeriodicSync,
  notificationSupport,
  requestPermission,
  showNotification,
} from '@/lib/notifications'
import { useActiveGoals, useAppStore } from '@/store/useAppStore'
import { Button } from '@/components/ui/Button'
import { Switch } from '@/components/ui/Switch'
import { Segmented } from '@/components/ui/Segmented'

interface Props {
  notify: (text: string, tone?: 'info' | 'success' | 'error') => void
}

const MAX_TIMES = 6

export function SettingsPage({ notify }: Props) {
  const goals = useActiveGoals()
  const allGoals = useAppStore((s) => s.goals)
  const completions = useAppStore((s) => s.completions)
  const settings = useAppStore((s) => s.settings)
  const setSettings = useAppStore((s) => s.setSettings)
  const setReminders = useAppStore((s) => s.setReminders)
  const muteFor = useAppStore((s) => s.muteFor)
  const muteToday = useAppStore((s) => s.muteToday)
  const unmute = useAppStore((s) => s.unmute)
  const replaceData = useAppStore((s) => s.replaceData)
  const resetAll = useAppStore((s) => s.resetAll)
  const clearHistory = useAppStore((s) => s.clearHistory)

  const [permission, setPermission] = useState(notificationSupport())
  const fileInput = useRef<HTMLInputElement>(null)

  const now = useNow()
  const reminders = settings.reminders
  const muted =
    reminders.mutedIndefinitely ||
    (reminders.mutedUntil !== null && new Date(reminders.mutedUntil).getTime() > now)

  const askPermission = async () => {
    const result = await requestPermission()
    setPermission(result)
    if (result === 'granted') {
      notify('Notifications are on. You’ll get your first nudge at the next scheduled time.', 'success')
      void enablePeriodicSync()
    } else if (result === 'denied') {
      notify('Your browser blocked notifications. Enable them for this site in site settings.', 'error')
    }
  }

  const updateTime = (index: number, value: string) => {
    const times = [...reminders.times]
    times[index] = value
    setReminders({ times })
  }

  const commitTimes = () => {
    const cleaned = reminders.times
      .filter((time) => parseTime(time) !== null)
      .sort((a, b) => (parseTime(a) ?? 0) - (parseTime(b) ?? 0))
    setReminders({ times: cleaned.length > 0 ? cleaned : ['09:00'] })
  }

  const importFile = async (file: File) => {
    const text = await file.text()
    const result = replaceData(text)
    if (result.ok) {
      notify('Backup restored.', 'success')
    } else {
      notify(result.error, 'error')
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-lg font-semibold">Settings</h1>

      {/* ---------- Reminders ---------- */}
      <section className="card p-5">
        <h2 className="text-sm font-semibold">Daily reminders</h2>
        <p className="muted mt-0.5 text-sm">
          Three nudges a day by default. Change the times, pick the days, or mute the lot.
        </p>

        {permission !== 'granted' && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/8 p-3.5">
            <p className="text-sm font-medium">
              {permission === 'unsupported'
                ? 'This browser doesn’t support notifications.'
                : permission === 'denied'
                  ? 'Notifications are blocked for this site.'
                  : 'Notifications aren’t switched on yet.'}
            </p>
            <p className="muted mt-1 text-xs leading-relaxed">
              {permission === 'denied'
                ? 'Open your browser’s site settings for this page and set Notifications to “Allow”, then reload.'
                : 'Your browser needs to grant permission before reminders can appear.'}
            </p>
            {permission === 'default' && (
              <Button size="sm" variant="primary" className="mt-3" onClick={askPermission}>
                Turn on notifications
              </Button>
            )}
          </div>
        )}

        <div className="mt-2 divide-y divide-[var(--border)]">
          <Switch
            label="Reminders enabled"
            description="Master switch. Turning this off stops every reminder, including the summary."
            checked={reminders.enabled}
            onChange={(enabled) => setReminders({ enabled })}
          />
          <Switch
            label="Skip when the day is already done"
            description="No point being nagged when everything is ticked."
            checked={reminders.skipWhenDayComplete}
            onChange={(skipWhenDayComplete) => setReminders({ skipWhenDayComplete })}
            disabled={!reminders.enabled}
          />
          <Switch
            label="Play a chime"
            description="A short sound alongside the notification."
            checked={reminders.sound}
            onChange={(sound) => setReminders({ sound })}
            disabled={!reminders.enabled}
          />
          <Switch
            label="End-of-day summary"
            description={`A wrap-up at ${formatTime12(reminders.summaryTime)} with your score for the day.`}
            checked={reminders.dailySummary}
            onChange={(dailySummary) => setReminders({ dailySummary })}
            disabled={!reminders.enabled}
          />
        </div>

        {reminders.dailySummary && (
          <label className="mt-2 flex items-center justify-between gap-3 text-sm">
            <span className="muted">Summary time</span>
            <input
              type="time"
              className="field w-36"
              value={reminders.summaryTime}
              onChange={(event) => setReminders({ summaryTime: event.target.value })}
            />
          </label>
        )}

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold">Reminder times</span>
            <Button
              size="sm"
              variant="ghost"
              disabled={reminders.times.length >= MAX_TIMES}
              onClick={() => setReminders({ times: [...reminders.times, '18:00'] })}
            >
              + Add a time
            </Button>
          </div>
          <div className="space-y-2">
            {reminders.times.map((time, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  type="time"
                  className="field flex-1"
                  value={time}
                  aria-label={`Reminder ${index + 1}`}
                  onChange={(event) => updateTime(index, event.target.value)}
                  onBlur={commitTimes}
                />
                <span className="muted w-20 text-xs tabular-nums">{formatTime12(time)}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={reminders.times.length <= 1}
                  aria-label={`Remove reminder ${index + 1}`}
                  onClick={() => setReminders({ times: reminders.times.filter((_, i) => i !== index) })}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <span className="mb-2 block text-xs font-semibold">Days to remind me</span>
          <div className="flex gap-1.5">
            {weekdayOrder(settings.weekStartsOn).map((day) => {
              const active = reminders.days.includes(day)
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() =>
                    setReminders({
                      days: active
                        ? reminders.days.filter((d) => d !== day)
                        : [...reminders.days, day].sort(),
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
        </div>

        <div className="mt-5 rounded-xl bg-[var(--surface-sunken)] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">
              {muted
                ? reminders.mutedIndefinitely
                  ? 'Muted until you turn them back on'
                  : `Muted until ${new Date(reminders.mutedUntil ?? '').toLocaleString()}`
                : 'Reminders are active'}
            </span>
            {muted && (
              <Button size="sm" variant="primary" onClick={unmute}>
                Unmute
              </Button>
            )}
          </div>
          {!muted && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => muteFor(1)}>
                Mute 1 hour
              </Button>
              <Button size="sm" variant="secondary" onClick={() => muteFor(4)}>
                Mute 4 hours
              </Button>
              <Button size="sm" variant="secondary" onClick={muteToday}>
                Mute for today
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setReminders({ mutedIndefinitely: true })}
              >
                Mute all
              </Button>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              if (notificationSupport() !== 'granted') {
                await askPermission()
                return
              }
              const ok = await showNotification(
                'This is what a reminder looks like',
                `${goals.length} goal${goals.length === 1 ? '' : 's'} on your list today.`,
                'discipline-test',
                reminders.sound,
              )
              notify(ok ? 'Test notification sent.' : 'Could not show the notification.', ok ? 'success' : 'error')
            }}
          >
            Send a test notification
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              const ok = await enablePeriodicSync()
              notify(
                ok
                  ? 'Background reminders enabled for the installed app.'
                  : 'Your browser doesn’t offer background reminders. Keep the tab pinned instead.',
                ok ? 'success' : 'info',
              )
            }}
          >
            Enable background reminders
          </Button>
        </div>

        <p className="subtle mt-3 text-xs leading-relaxed">
          Reminders fire while this page is open in any tab — that’s why pinning it matters. Installing the
          app (address-bar install icon) also lets Chrome and Edge wake it in the background.
        </p>
      </section>

      {/* ---------- Appearance ---------- */}
      <section className="card p-5">
        <h2 className="text-sm font-semibold">Appearance & scoring</h2>

        <div className="mt-4 space-y-4">
          <label className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium">Theme</span>
            <Segmented
              ariaLabel="Theme"
              size="sm"
              value={settings.theme}
              onChange={(theme: ThemeMode) => setSettings({ theme })}
              options={[
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
            />
          </label>

          <label className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium">Week starts on</span>
            <Segmented
              ariaLabel="Week starts on"
              size="sm"
              value={settings.weekStartsOn}
              onChange={(weekStartsOn: 0 | 1) => setSettings({ weekStartsOn })}
              options={[
                { value: 1, label: 'Monday' },
                { value: 0, label: 'Sunday' },
              ]}
            />
          </label>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Success bar</span>
              <span className="text-sm font-semibold tabular-nums">
                {Math.round(settings.successThreshold * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={100}
              step={5}
              value={Math.round(settings.successThreshold * 100)}
              onChange={(event) => setSettings({ successThreshold: Number(event.target.value) / 100 })}
              className="mt-2 w-full accent-emerald-600"
              aria-label="Success threshold"
            />
            <p className="muted mt-1 text-xs">
              A day counts as a win — and keeps your streak alive — once you’ve ticked this share of the
              day’s goals.
            </p>
          </div>
        </div>
      </section>

      {/* ---------- Data ---------- */}
      <section className="card p-5">
        <h2 className="text-sm font-semibold">Your data</h2>
        <p className="muted mt-0.5 text-sm">
          Everything lives in this browser only — no account, no server, nothing uploaded. Back it up before
          you clear browser data or switch machines.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => downloadBackup(useAppStore.getState())}>
            Download backup (JSON)
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => downloadCsv(allGoals, completions, lastNDays(365))}
          >
            Export a year (CSV)
          </Button>
          <Button size="sm" variant="secondary" onClick={() => fileInput.current?.click()}>
            Restore from backup
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void importFile(file)
              event.target.value = ''
            }}
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--border)] pt-4">
          <Button
            size="sm"
            variant="ghost"
            className="text-rose-600 dark:text-rose-400"
            onClick={() => {
              if (confirm('Clear every tick but keep your goals? This cannot be undone.')) {
                clearHistory()
                notify('History cleared.', 'success')
              }
            }}
          >
            Clear all history
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-rose-600 dark:text-rose-400"
            onClick={() => {
              if (confirm('Delete all goals and history and start over? This cannot be undone.')) {
                resetAll(false)
                notify('Everything reset.', 'success')
              }
            }}
          >
            Reset everything
          </Button>
        </div>
      </section>

      <p className="subtle pb-2 text-center text-xs">
        Discipline · works offline · your data never leaves this device
      </p>
    </div>
  )
}
