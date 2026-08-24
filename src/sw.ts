/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { idbGet, idbSet } from './lib/idb'
import {
  FIRED_KEY,
  SNAPSHOT_KEY,
  buildCopy,
  dueSlots,
  pruneFired,
  shouldSkip,
  type ReminderSnapshot,
} from './lib/reminder-core'

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>
}

precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

// The app is a single-page app: every navigation resolves to index.html so the
// tracker keeps working with no network at all.
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('index.html'), {
    denylist: [/^\/api\//, /\/[^/?]+\.[^/]+$/],
  }),
)

self.addEventListener('install', () => {
  void self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

interface ShowMessage {
  type: 'SHOW_NOTIFICATION'
  payload: { title: string; body: string; tag: string; renotify?: boolean; silent?: boolean }
}

interface SyncMessage {
  type: 'SYNC_SNAPSHOT'
  payload: ReminderSnapshot
}

type IncomingMessage = ShowMessage | SyncMessage | { type: 'SKIP_WAITING' }

self.addEventListener('message', (event) => {
  const data = event.data as IncomingMessage | undefined
  if (!data || typeof data.type !== 'string') return

  if (data.type === 'SKIP_WAITING') {
    void self.skipWaiting()
    return
  }

  if (data.type === 'SHOW_NOTIFICATION') {
    const { title, body, tag, renotify = true, silent = false } = data.payload
    event.waitUntil(showReminder(title, body, tag, renotify, silent))
    return
  }

  if (data.type === 'SYNC_SNAPSHOT') {
    event.waitUntil(idbSet(SNAPSHOT_KEY, data.payload))
  }
})

async function showReminder(
  title: string,
  body: string,
  tag: string,
  renotify: boolean,
  silent: boolean,
): Promise<void> {
  await self.registration.showNotification(title, {
    body,
    tag,
    renotify,
    silent,
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-72.png',
    data: { url: '/', openedAt: Date.now() },
    requireInteraction: false,
    actions: [
      { action: 'open', title: 'Open tracker' },
      { action: 'snooze', title: 'Snooze 1 hour' },
    ],
  } as NotificationOptions)
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  if (event.action === 'snooze') {
    event.waitUntil(snoozeOneHour())
    return
  }

  event.waitUntil(focusApp())
})

async function snoozeOneHour(): Promise<void> {
  const snapshot = await idbGet<ReminderSnapshot>(SNAPSHOT_KEY)
  if (!snapshot) return
  const until = new Date(Date.now() + 60 * 60 * 1000).toISOString()
  await idbSet(SNAPSHOT_KEY, { ...snapshot, mutedUntil: until })
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  for (const client of clients) client.postMessage({ type: 'SNOOZE', until })
}

async function focusApp(): Promise<void> {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  for (const client of clients) {
    if ('focus' in client) {
      client.postMessage({ type: 'NOTIFICATION_OPENED' })
      await client.focus()
      return
    }
  }
  await self.clients.openWindow('/')
}

/**
 * Chrome-only fallback: when the PWA is installed but no tab is open, the
 * browser wakes the worker roughly once an hour and we replay any slot that
 * became due in the meantime.
 */
self.addEventListener('periodicsync', (event) => {
  const sync = event as ExtendableEvent & { tag?: string }
  if (sync.tag !== 'discipline-reminders') return
  sync.waitUntil(runBackgroundCheck())
})

async function runBackgroundCheck(): Promise<void> {
  const snapshot = await idbGet<ReminderSnapshot>(SNAPSHOT_KEY)
  if (!snapshot) return

  // Don't duplicate a reminder an open tab has already handled.
  const clients = await self.clients.matchAll({ type: 'window' })
  if (clients.length > 0) return

  const now = new Date()
  const fired = (await idbGet<string[]>(FIRED_KEY)) ?? []
  const slots = dueSlots(snapshot, fired, now)
  if (slots.length === 0) return

  const next = [...fired]
  for (const slot of slots) {
    next.push(slot.id)
    if (shouldSkip(snapshot, slot)) continue
    const copy = buildCopy(snapshot, slot, now.getHours())
    await showReminder(copy.title, copy.body, copy.tag, true, false)
  }
  await idbSet(FIRED_KEY, pruneFired(next, now))
}
