#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const macScopeManifestPath = path.join(root, '.testgate-mac.json')

export function resolveMacosTests(platform = process.platform, env = process.env) {
  if (platform !== 'darwin' || env.PRODUCT_CI_MACOS_FULL === '1') return null
  const scopeRaw = env.PRODUCT_CI_MAC_SCOPE_JSON
  if (scopeRaw) {
    const parsed = JSON.parse(scopeRaw)
    if (Array.isArray(parsed) && parsed.length > 0) return parsed
    if (parsed && Array.isArray(parsed.tests) && parsed.tests.length > 0) return parsed.tests
  }
  const manifest = JSON.parse(readFileSync(macScopeManifestPath, 'utf8'))
  if (!Array.isArray(manifest.tests) || manifest.tests.length === 0) {
    throw new Error('.testgate-mac.json must declare a non-empty tests array')
  }
  return manifest.tests
}

function run(command, argv, options = {}) {
  const result = spawnSync(command, argv, {
    cwd: root,
    stdio: 'inherit',
    ...options,
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}

function scriptsWithExtension(directory, extension) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) return scriptsWithExtension(file, extension)
    return file.endsWith(extension) ? [file] : []
  })
}

function main() {
  const macosTests = resolveMacosTests(process.platform, process.env)
  if (macosTests) {
    run(process.execPath, ['--test', ...macosTests])
    return
  }

  for (const directory of ['room', 'skill/scripts', 'scripts']) {
    for (const file of scriptsWithExtension(path.join(root, directory), '.mjs')) run(process.execPath, ['--check', file])
  }
  run(process.execPath, ['--test', 'skill/scripts/runtime-contract.test.mjs'])
  run(process.execPath, ['experiments/aiterm-unified-delivery-repro.mjs'])
  run(process.execPath, ['--test', 'scripts/ci-contract.test.mjs', 'scripts/docs-contract.test.mjs'])
  run(process.execPath, ['--test', 'skill/scripts/parent-backup.test.mjs', 'skill/scripts/parent-delivery.test.mjs', 'skill/scripts/parent-windows-process.test.mjs', 'skill/scripts/parent-process.test.mjs', 'skill/scripts/parent-platform-atomic.test.mjs', 'skill/scripts/parent-platform-darwin-exit.test.mjs', 'skill/scripts/parent-platform-unlinked-executable.test.mjs', 'room/parent-client.test.mjs'])
  run(process.execPath, ['experiments/delivery-receipt-repro.mjs'])
  run(process.execPath, ['experiments/http-utf8-body-repro.mjs'])
  run(process.execPath, ['experiments/windows-seat-mux-repro.mjs'])
  run(process.execPath, ['experiments/seat-placement-repro.mjs'])

  if (process.platform !== 'win32') {
    for (const file of scriptsWithExtension(path.join(root, 'skill/scripts'), '.sh')) run('bash', ['-n', file])
    run(process.execPath, ['experiments/alarm-lattice-cli-fallback-repro.mjs'])
  }

  run(process.execPath, ['room/client.mjs', 'diagnostics'], {
    env: { ...process.env, PEERTABLE_URL: '' },
  })
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
