# Discipline — Daily Goal Tracker

A web app for tracking day-to-day goals on a grid: **goals down the left, dates across the top, a
checkbox for every day**. It turns those ticks into streaks and analytics, and nudges you three times
a day so you actually check in.

Everything is stored in your own browser. No account, no sign-up, no server, nothing uploaded — and it
works with no internet connection.

---

## Quick start

You need [**Node.js 20 or newer**](https://nodejs.org) (that's the only prerequisite — check with
`node -v`) and any modern browser: Chrome, Edge, Firefox, Safari, Brave, Arc.

```bash
git clone <your-repo-url>
```

```bash
cd smart-day-tracking && npm install && npm run app:install
```

That's it. `app:install` builds the app, registers a background service so it's always available at
`http://localhost:5173`, and opens it in your browser. It works on **macOS, Windows and Linux** — the
right setup is chosen for your system automatically.

Want to try it without installing anything permanent? Use `npm run dev` instead and open
http://localhost:5174.

> **Nothing leaves your machine.** The server binds to `127.0.0.1` (loopback) only. It is not
> reachable from your network, and there is no backend, no telemetry and no account system anywhere
> in this project.

---

## What it does

### 🗓️ The grid (Tracker)
- Goals on the left, every date across the top, one tickable box per goal per day.
- Week / two-week / month views, with the goal column and date header pinned while you scroll.
- Click a date number to tick or clear the entire day.
- Per-day score at the bottom, per-goal streak next to each name.
- Dashed boxes mark days a goal isn't scheduled — ticking one still counts as a bonus.
- Optional grouping by life area, and CSV export of the visible range.

### ☀️ Today
A focused list of just today's goals with big tap targets, a progress ring and your current streak.

### 📊 Analytics
- Completion rate over 7 / 30 / 90 / 365 days, with a week-on-week delta.
- Current and longest streak, perfect days, and days that cleared your success bar.
- Daily completion trend chart with a hover readout.
- Best and worst **days of the week**, and completion by **life area**.
- Every goal ranked, each with a 30-day sparkline, rate and streak.
- A year-long heatmap — one square per day.
- Month-by-month table.
- Plain-language insights: what improved, what's slipping, and what to do about it.

### 🔔 Reminders
- **Three notifications a day** out of the box — 9:00, 14:00 and 20:00.
- Change the times, add up to six, or remove them.
- Choose which days of the week they fire on.
- Skip the reminder when everything is already ticked.
- Optional end-of-day summary with your score.
- **Mute** for 1 hour, 4 hours, the rest of today, or indefinitely — plus a one-tap
  "Snooze 1 hour" button on the notification itself.
- Each notification names what's still outstanding.

### 🎯 Goals
Daily, specific-weekdays, or flexible "X times a week" goals. Emoji, colour, life area, and a
"why it matters" note. Reorder them, archive them (history is kept) or delete them.

### Also
- Light / dark / system theme.
- Installable PWA with its own startup screen; works fully offline.
- Keyboard shortcuts: `N` for a new goal, `1`–`5` to switch tabs.
- JSON backup and restore, plus CSV export.
- Adjustable "success bar" — the share of a day's goals that counts as a win and keeps a streak alive.

---

## Running it like a real app (no terminal)

Two things make the desktop icon work on its own:

**1. The app is cached, so it opens even with nothing running.** After the first visit, the service
worker holds the whole app offline. Click the icon with the server down, your machine off Wi-Fi,
whatever — it still opens, with all your goals and history intact.

**2. A background service keeps it served**, so the cache can refresh and updates can reach you.
`npm run app:install` sets that up:

| Your system | What gets installed | Removed by |
| --- | --- | --- |
| **macOS** | A `launchd` login item (`~/Library/LaunchAgents/com.discipline.tracker.plist`) plus a double-clickable `Discipline.app` launcher | `npm run app:uninstall` |
| **Windows** | A windowless Startup entry (`Discipline.vbs` in your Startup folder) | `npm run app:uninstall` |
| **Linux** | A `systemd --user` service (`discipline.service`) | `npm run app:uninstall` |

Uninstalling never touches your goals or history — those live in the browser, not in these files.

### Putting the icon on your Dock, Taskbar or home screen

**Desktop (Chrome / Edge / Brave):** open `http://localhost:5173`, then use the install icon in the
address bar, or **⋮ → Cast, save and share → Install page as app**. You get a real app icon, its own
window with no browser chrome, and a proper startup screen.

**Firefox / Safari on desktop:** these don't install web apps. Pin the tab instead — right-click the
tab → **Pin tab**. It survives browser restarts and takes almost no space.

**Android:** open the address in Chrome → **⋮ → Add to Home screen**.
**iPhone / iPad:** open in Safari → **Share → Add to Home Screen**.

To reach it from your phone, it needs to be [deployed online](#deploying) — the local server is
loopback-only by design.

---

## Development

```bash
npm install
npm run dev
```

Then open http://localhost:5174. The dev server deliberately uses **5174** so it never fights with
the installed app on **5173**.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload, on :5174 |
| `npm run build` | Type-check and produce `dist/` |
| `npm run serve` | Serve the built app on :5173 (what the background service runs) |
| `npm test` | Run the unit tests |
| `npm run check` | Types + lint + tests — run this before pushing |
| `npm run app:install` | Build + register the background service + launcher |
| `npm run app:uninstall` | Remove the background service and launcher |

---

## Deploying

You don't have to — the local setup above needs no host at all. But putting it online means the same
app follows you to your phone and any other machine.

`npm run build` produces a fully static `dist/` folder. Drop it on any static host — Netlify, Vercel,
Cloudflare Pages, GitHub Pages, S3, nginx.

Two things matter:

1. **Serve over HTTPS.** Notifications and service workers only work on HTTPS (or `localhost`).
2. **No rewrite rules needed.** The app uses hash routing (`/#/tracker`), so a plain static host works
   as-is.

Deploying under a sub-path (e.g. a GitHub Pages project site)? Build with a base:

```bash
npm run build -- --base=/your-repo-name/
```

> Data does **not** sync between installs. A browser on your laptop and a browser on your phone each
> keep their own copy. Move history across with **Settings → Download backup**, then **Restore from
> backup** on the other device.

---

## Getting reminders to actually fire

The web has one hard limit: **a browser can only notify you if something of yours is running.** So:

| How you use it | What you get |
| --- | --- |
| **Installed app left open** (recommended) | All reminders fire, exactly on time, in their own window. |
| **Pinned tab** — right-click the tab → *Pin tab* | Same. Survives browser restarts, takes almost no space. |
| **Installed app, window closed** | Chrome may still wake it in the background for an hour-granularity catch-up. Turn this on with **Settings → Enable background reminders**. |
| **Everything closed** | No reminders until you open it again. Nothing is lost — the app catches up on the day's state as soon as it opens. |

Grant notification permission when asked, or from **Settings → Turn on notifications**. If you
blocked it by accident, re-allow it in your browser's site settings for the page, then reload.

A reminder that's more than 45 minutes late is dropped rather than replayed, so reopening a laptop in
the evening doesn't dump the whole day's notifications on you at once.

**Note for Firefox and Safari:** background reminders (the "wake it up while closed" trick) are
Chrome/Edge only. Reminders still work normally in Firefox and Safari while the app or tab is open.

---

## Where your data lives

- Goals, ticks and settings: **`localStorage`**, under the key `discipline.v1`.
- Reminder state the service worker needs while no window is open: **IndexedDB**, database
  `discipline`.

Clearing site data wipes both, so **use Settings → Download backup (JSON)** before you clear your
browser or move to another machine. Restoring is on the same screen. There's also a CSV export if you
want the raw grid in a spreadsheet.

---

## Troubleshooting

**The icon opens a blank page or "can't connect".**
The background service isn't running. Re-run `npm run app:install`. On macOS check
`launchctl list | grep discipline`; on Linux `systemctl --user status discipline`.

**I moved or renamed the project folder.**
The background service points at the old path. Re-run `npm run app:install` from the new location.

**Port 5173 is already in use.**
Something else has it. Run the setup with a different port — `PORT=5180 npm run app:install` — and
install the app icon from that address instead.

**Reminders never appear.**
Check three things in order: notification permission is granted (Settings shows a warning if not),
reminders aren't muted (Settings → the mute panel), and the app or a pinned tab is actually open.
**Settings → Send a test notification** confirms the whole chain in one click.

**`npm install` fails with an EACCES cache error.**
Your npm cache has root-owned files. Fix with `sudo chown -R $(id -u):$(id -g) ~/.npm`.

**I want to start over.**
**Settings → Reset everything** clears all goals and history. Back up first if you're unsure.

---

## About the Android app

This is built as an installable PWA, which is the groundwork for a native Android version:

- Installing from Chrome on Android already gives a home-screen icon, a splash screen and a
  standalone window.
- Wrapping the same `dist/` in [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) or a
  Trusted Web Activity produces a Play Store APK with no rewrite.
- Going fully native later means reusing `src/lib/` — the date, scoring, streak and reminder logic is
  deliberately free of React and DOM dependencies. Only the components would be rewritten.

For truly reliable background notifications on Android (fire even when the app has never been
opened), you'd add a push server and Web Push subscriptions. That's the one piece a purely local app
can't do.

---

## How the code is laid out

```
src/
  lib/
    date.ts            Local-time date keys — never UTC, so days never shift
    goals.ts           Scheduling rules, day scoring, categories
    stats.ts           Streaks, aggregates, weekday/category splits, insights
    reminder-core.ts   Which reminder is due, what it says — pure, shared with the worker
    notifications.ts   Permission, the in-page ticker, service-worker messaging
    storage.ts         Persistence, validation, backup/restore, CSV
    idb.ts             Tiny IndexedDB key/value store (page + worker)
  store/useAppStore.ts Zustand store; every mutation persists
  components/          Grid, charts, goal editor, UI primitives
  pages/               Today, Tracker, Analytics, Goals, Settings
  sw.ts                Service worker: offline cache, notification clicks, background check
server/serve.mjs       Zero-dependency static server for the installed app
scripts/               Per-platform install/uninstall + the macOS launcher bundle
```

`src/lib/` has no React imports, which is why it's directly unit-testable — and portable to a native
app later. 46 tests cover date arithmetic across DST and year boundaries, scheduling and scoring,
streak edge cases, reminder timing and muting, and backup round-trips.

---

## Built with

React 19 · TypeScript · Vite · Tailwind CSS v4 · Zustand · Workbox · Vitest

## License

MIT — see [LICENSE](LICENSE).
