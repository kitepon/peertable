#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const args = process.argv.slice(2)
const full = process.env.TESTGATE_FULL === '1' || args.includes('--full')
const extraArgs = args.filter((arg) => arg !== '--full')

const defaultTargets = [
  'room/*.test.mjs',
  'skill/scripts/*.test.mjs',
  'scripts/*.test.mjs',
]
const runner = [
  process.execPath,
  '--test',
  ...(extraArgs.length > 0 ? extraArgs : defaultTargets),
]

const testgate =
  process.env.TESTGATE_BIN ||
  '/srv/bellteam/shared/tools/testgate/current/bin/testgate.mjs'
const base = process.env.TESTGATE_BASE || 'origin/main'

const useGate = !full && extraArgs.length === 0 && existsSync(testgate)
const cmd = useGate
  ? [process.execPath, testgate, 'run', '--base', base, '--', ...runner]
  : runner

const result = spawnSync(cmd[0], cmd.slice(1), {
  stdio: 'inherit',
  env: process.env,
})
if (result.error) throw result.error
process.exit(result.status ?? 1)
