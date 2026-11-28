import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const server = fileURLToPath(new URL('./server.mjs', import.meta.url))
const sha = value => createHash('sha256').update(value).digest('hex')

async function freePort () {
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const { port } = probe.address()
  await new Promise(resolve => probe.close(resolve))
  return port
}

async function start (env) {
  const dir = mkdtempSync(join(tmpdir(), 'peertable-gate-'))
  const port = await freePort()
  const child = spawn(process.execPath, [server], { env: { ...process.env, PEERTABLE_PORT: String(port), PEERTABLE_DATA: dir, ...env }, stdio: ['ignore', 'ignore', 'pipe'] })
  let output = ''
  const ready = new Promise((resolve, reject) => {
    child.stderr.on('data', chunk => { output += chunk; if (output.includes('server on :' + port)) resolve(port) })
    child.once('exit', code => reject(new Error('exit ' + code + ': ' + output)))
  })
  return { child, dir, ready, output: () => output }
}

const post = (port, token) => fetch('http://127.0.0.1:' + port + '/api/gate/messages', {
  method: 'POST', body: '{}', headers: { 'content-type': 'application/json', ...(token ? { 'X-Peertable-Token': token } : {}) } }).then(r => r.status)

test('hash設定: 正しいtokenは認証を通り(400=本文不正)、違う/無しは403', async t => {
  const env = { PEERTABLE_POST_TOKEN_SHA256: sha('gate-token') }
  const room = await start(env)
  t.after(() => { room.child.kill(); rmSync(room.dir, { recursive: true, force: true }) })
  const port = await room.ready
  assert.notEqual(await post(port, 'gate-token'), 403)
  assert.equal(await post(port, 'other'), 403)
  assert.equal(await post(port), 403)
})

test('不正なhash、またはTOKENとの併用は起動を拒否する', async () => {
  for (const env of [{ PEERTABLE_POST_TOKEN_SHA256: 'xyz' }, { PEERTABLE_POST_TOKEN_SHA256: sha('a'), PEERTABLE_POST_TOKEN: 'a' }]) {
    const room = await start(env)
    await assert.rejects(room.ready, /must be 64 lowercase hex/)
    rmSync(room.dir, { recursive: true, force: true })
  }
})
