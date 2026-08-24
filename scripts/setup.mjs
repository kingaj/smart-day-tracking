#!/usr/bin/env node
/**
 * Cross-platform dispatcher for `npm run app:install` / `app:uninstall`.
 * npm scripts can't assume bash exists (Windows), so the platform choice
 * happens here rather than in the script field.
 */
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const action = process.argv[2] === 'uninstall' ? 'uninstall' : 'install'

const RUNNERS = {
  darwin: () => ['bash', [join(HERE, `${action}-macos.sh`)]],
  linux: () => ['bash', [join(HERE, `${action}-linux.sh`)]],
  win32: () => [
    'powershell',
    ['-ExecutionPolicy', 'Bypass', '-File', join(HERE, `${action}-windows.ps1`)],
  ],
}

const runner = RUNNERS[process.platform]

if (!runner) {
  console.error(`No automatic setup for "${process.platform}".`)
  console.error('Run `npm run build` then `npm run serve`, and add that command to your')
  console.error('system\'s startup items so the app is always available at localhost:5173.')
  process.exit(1)
}

const [command, args] = runner()
const result = spawnSync(command, args, { stdio: 'inherit' })
process.exit(result.status ?? 1)
