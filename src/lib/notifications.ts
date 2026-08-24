import { idbGet, idbSet } from './idb'
import {
  FIRED_KEY,
  SNAPSHOT_KEY,
  buildCopy,
  dueSlots,
  pruneFired,
  shouldSkip,
  type ReminderSnapshot,
} from './reminder-core'

export type PermissionState = NotificationPermission | 'unsupported'

export function notificationSupport(): PermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

export function isSecureEnough(): boolean {
  if (typeof window === 'undefined') return false
  return window.isSecureContext || location.hostname === 'localhost'
}

export async function requestPermission(): Promise<PermissionState> {
  if (!('Notification' in window)) return 'unsupported'
  if (Notification.permission !== 'default') return Notification.permission
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

async function registration(): Promise<ServiceWorkerRegistration | undefined> {
  if (!('serviceWorker' in navigator)) return undefined
  try {
    return await navigator.serviceWorker.ready
  } catch {
    return undefined
  }
}

function chime(): void {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    const ctx = new Ctor()
    const now = ctx.currentTime
    for (const [index, freq] of [880, 1174.7].entries()) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0, now + index * 0.16)
      gain.gain.linearRampToValueAtTime(0.14, now + index * 0.16 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.16 + 0.4)
      osc.connect(gain).connect(ctx.destination)
      osc.start(now + index * 0.16)
      osc.stop(now + index * 0.16 + 0.45)
    }
    setTimeout(() => void ctx.close(), 1200)
  } catch {
    /* audio is a nicety, never a failure */
  }
}

export async function showNotification(
  title: string,
  body: string,
  tag: string,
  sound: boolean,
): Promise<boolean> {
  if (notificationSupport() !== 'granted') return false
  const reg = await registration()
  if (reg) {
    reg.active?.postMessage({
      type: 'SHOW_NOTIFICATION',
      payload: { title, body, tag, renotify: true, silent: false },
    })
  } else {
    try {
      new Notification(title, { body, tag, icon: '/icons/icon-192.png' })
    } catch {
      return false
    }
  }
  if (sound) chime()
  return true
}

/** Push the latest day state to the worker so background wake-ups have context. */
export async function syncSnapshot(snapshot: ReminderSnapshot): Promise<void> {
  const stamped = { ...snapshot, updatedAt: Date.now() }
  await idbSet(SNAPSHOT_KEY, stamped)
  const reg = await registration()
  reg?.active?.postMessage({ type: 'SYNC_SNAPSHOT', payload: stamped })
}

export async function enablePeriodicSync(): Promise<boolean> {
  const reg = await registration()
  if (!reg || !('periodicSync' in reg)) return false
  try {
    const periodic = (reg as unknown as {
      periodicSync: { register: (tag: string, opts: { minInterval: number }) => Promise<void> }
    }).periodicSync
    const status = await navigator.permissions.query({
      name: 'periodic-background-sync' as PermissionName,
    })
    if (status.state !== 'granted') return false
    await periodic.register('discipline-reminders', { minInterval: 60 * 60 * 1000 })
    return true
  } catch {
    return false
  }
}

const TICK_MS = 30_000

/**
 * Drives reminders while a tab is open. The service worker covers the installed
 * standalone case; this covers the far more common "pinned tab" case.
 */
export class ReminderEngine {
  private timer: ReturnType<typeof setInterval> | undefined
  private running = false
  private getSnapshot: () => ReminderSnapshot
  private onFire: (slotId: string) => void

  constructor(getSnapshot: () => ReminderSnapshot, onFire: (slotId: string) => void) {
    this.getSnapshot = getSnapshot
    this.onFire = onFire
  }

  start(): void {
    if (this.timer) return
    this.timer = setInterval(() => void this.tick(), TICK_MS)
    document.addEventListener('visibilitychange', this.handleVisibility)
    window.addEventListener('focus', this.handleVisibility)
    void this.tick()
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = undefined
    document.removeEventListener('visibilitychange', this.handleVisibility)
    window.removeEventListener('focus', this.handleVisibility)
  }

  private handleVisibility = () => {
    if (document.visibilityState === 'visible') void this.tick()
  }

  async tick(): Promise<void> {
    if (this.running) return
    this.running = true
    try {
      const snapshot = this.getSnapshot()
      await syncSnapshot(snapshot)
      if (notificationSupport() !== 'granted') return

      const now = new Date()
      const fired = (await idbGet<string[]>(FIRED_KEY)) ?? []
      const slots = dueSlots(snapshot, fired, now)
      if (slots.length === 0) return

      const next = [...fired]
      for (const slot of slots) {
        next.push(slot.id)
        if (shouldSkip(snapshot, slot)) continue
        const copy = buildCopy(snapshot, slot, now.getHours())
        await showNotification(copy.title, copy.body, copy.tag, snapshot.sound)
        this.onFire(slot.id)
      }
      await idbSet(FIRED_KEY, pruneFired(next, now))
    } finally {
      this.running = false
    }
  }
}
