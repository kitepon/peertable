import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { ensureBridge } from './ensure-project-runtime.mjs'

test('新規runtimeは鍵のファイルを作らず、秘密値を公開PTYへ渡さない', async t => {
  const project = realpathSync(mkdtempSync(join(tmpdir(), 'peertable-runtime-credential-')))
  t.after(() => rmSync(project, { recursive: true, force: true }))
  const team = join(project, '.team')
  mkdirSync(team)
  writeFileSync(join(team, 'setup-state.json'), JSON.stringify({ room: 'fixture', server_url: 'http://localhost', mode: 'standalone' }))
  const env = { ...process.env, PEERTABLE_POST_TOKEN: 'fixture-credential-123' }
  let sent = false
  const aiterm = {
    call: async tool => { assert.equal(tool, 'pty_open') },
    structured: async (tool, args) => {
      if (tool === 'pty_close') return {}
      assert.equal(tool, 'pty_send')
      assert.equal(existsSync(join(team, 'credentials')), false)
      assert.ok(!args.text.includes('PEERTABLE_CREDENTIAL_FILE'))
      assert.ok(!args.text.includes('fixture-credential-123'))
      assert.ok(!args.text.includes('removed-node'))
      const stamp = new Date().toISOString()
      writeFileSync(join(team, 'alarm-bridge.json'), JSON.stringify({ pid: process.pid, ready_at: stamp, last_progress_at: stamp }))
      sent = true
      return {}
    },
  }
  const original = process.execPath
  process.execPath = join(project, 'removed-node')
  try {
    assert.equal((await ensureBridge(project, 'alarm', { aiterm, env })).status, 'started')
  } finally { process.execPath = original }
  assert.equal(sent, true)
})
