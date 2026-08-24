#!/usr/bin/env node
/**
 * Zero-dependency static server for the built app.
 *
 * This exists so the installed app has a stable origin that is always up —
 * without it, the desktop icon points at a dev server that only runs while a
 * terminal is open. Binds to loopback only: nothing is exposed to the network.
 */
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('../dist', import.meta.url)))
const PORT = Number(process.env.PORT ?? 5173)
const HOST = '127.0.0.1'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

async function resolveFile(urlPath) {
  // Strip query/hash and refuse anything that climbs out of dist/.
  const clean = decodeURIComponent(urlPath.split('?')[0].split('#')[0])
  const candidate = resolve(join(ROOT, normalize(clean)))
  if (!candidate.startsWith(ROOT)) return null

  try {
    const info = await stat(candidate)
    if (info.isFile()) return candidate
    if (info.isDirectory()) {
      const index = join(candidate, 'index.html')
      await stat(index)
      return index
    }
  } catch {
    /* fall through to the SPA fallback */
  }
  return null
}

const server = createServer(async (req, res) => {
  const file = (await resolveFile(req.url ?? '/')) ?? join(ROOT, 'index.html')
  const ext = extname(file)

  // The service worker and the shell must never be served stale, or an update
  // can never reach an already-installed app.
  const volatile = ext === '.html' || file.endsWith('sw.js') || file.endsWith('.webmanifest')

  res.writeHead(200, {
    'Content-Type': TYPES[ext] ?? 'application/octet-stream',
    'Cache-Control': volatile ? 'no-cache' : 'public, max-age=31536000, immutable',
    'Service-Worker-Allowed': '/',
    'X-Content-Type-Options': 'nosniff',
  })
  createReadStream(file).pipe(res)
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    // Already running — that is a success for our purposes, not a crash.
    console.log(`Discipline is already serving on http://${HOST}:${PORT}`)
    process.exit(0)
  }
  console.error(error)
  process.exit(1)
})

server.listen(PORT, HOST, () => {
  console.log(`Discipline is running at http://${HOST}:${PORT}`)
})
