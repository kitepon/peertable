#!/usr/bin/env node
// Peertable room サーバー。チャットルームの正本を所有し、Web UI を内蔵する。
// 起動: node server.mjs（PEERTABLE_PORT / PEERTABLE_DATA / PEERTABLE_POST_TOKEN で設定）
import http from 'node:http'
import { mkdirSync, readFileSync, appendFileSync, existsSync, rmSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { createHash, timingSafeEqual } from 'node:crypto'
import { isParentMember } from './parent-kind.mjs'
import { UI, INDEX } from './web-ui.mjs'
import { STATUS_STALE_MS, effectiveStatus, memberActivity, isTuiDeliveryTarget } from './member-view.mjs'

const SERVER_USAGE = 'usage: peertable-room\n設定は環境変数: PEERTABLE_PORT（既定8790）/ PEERTABLE_DATA（既定./peertable-data）/ PEERTABLE_POST_TOKEN（設定時のみ書込に要求）/ PEERTABLE_POST_TOKEN_SHA256（tokenのSHA-256。鍵を置かず照合する時。TOKENとは併用不可）\n'
const serverArg = process.argv[2]
if (serverArg === '-h' || serverArg === '--help') {
  process.stdout.write(SERVER_USAGE)
  process.exit(0)
}
if (serverArg === '-v' || serverArg === '--version') {
  const packagePath = join(dirname(fileURLToPath(import.meta.url)), '..', 'package.json')
  process.stdout.write(`${JSON.parse(readFileSync(packagePath, 'utf8')).version}\n`)
  process.exit(0)
}
if (serverArg !== undefined) {
  process.stderr.write(`unknown argument: ${serverArg}\n${SERVER_USAGE}`)
  process.exit(1)
}

const PORT = Number(process.env.PEERTABLE_PORT ?? 8790)
const DATA = process.env.PEERTABLE_DATA ?? './peertable-data'
const TOKEN = process.env.PEERTABLE_POST_TOKEN ?? null // 設定時のみ書込に要求（公開設置用）
// 鍵を置かずに照合したい設置用: token の SHA-256 (hex)。検証子なので漏れても書込はできない。空は未設定扱い
const TOKEN_SHA256 = process.env.PEERTABLE_POST_TOKEN_SHA256 || null
if (TOKEN_SHA256 !== null && (TOKEN !== null || !/^[0-9a-f]{64}$/.test(TOKEN_SHA256))) {
  process.stderr.write('PEERTABLE_POST_TOKEN_SHA256 must be 64 lowercase hex chars and cannot be combined with PEERTABLE_POST_TOKEN\n')
  process.exit(1)
}
const tokenOk = candidate => TOKEN_SHA256 === null
  ? candidate === TOKEN
  : typeof candidate === 'string' && timingSafeEqual(createHash('sha256').update(candidate).digest(), Buffer.from(TOKEN_SHA256, 'hex'))
const HEARTBEAT_MS = 25000 // SSE 心拍。中間の proxy が落とす前・client の見張りが切る前の間隔

mkdirSync(DATA, { recursive: true })

// **member の唯一の台帳**（オーナー裁定 2026-08-22）。member に帰属する情報は全部この
// SQLite の1行へ入れ、席file・settings欄・role単数欄などへの重複管理を禁止する。
// 読者・書き手は全員この台帳（HTTP API 経由）だけを見る。
const db = new DatabaseSync(join(DATA, 'room.db'))
db.exec(`
  PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS members (
    room TEXT NOT NULL,
    name TEXT NOT NULL,
    joined_at TEXT NOT NULL,
    harness TEXT, model TEXT, effort TEXT,
    roles TEXT,
    mission TEXT,
    delivery TEXT,
    observe TEXT,
    aiterm_session_id TEXT,
    status TEXT, status_at TEXT, busy_since TEXT,
    pane_token_hint INTEGER, usage_source TEXT,
    pid INTEGER, started_identity TEXT, argv_digest TEXT, identity_recorded_at TEXT,
    PRIMARY KEY (room, name)
  )
`)

// bridge 台帳と配送 receipt 台帳（決定102・103）。bridge の心拍と wakeup-bridge の TUI 投入成立だけが書く。
db.exec(`
  CREATE TABLE IF NOT EXISTS bridges (
    room TEXT NOT NULL, kind TEXT NOT NULL,
    pid INTEGER, state TEXT, detail TEXT, beat_at TEXT NOT NULL,
    PRIMARY KEY (room, kind)
  );
  CREATE TABLE IF NOT EXISTS deliveries (
    room TEXT NOT NULL, seq INTEGER NOT NULL, recipient TEXT NOT NULL,
    result TEXT NOT NULL, reason TEXT, at TEXT NOT NULL,
    PRIMARY KEY (room, seq, recipient)
  );
  CREATE TABLE IF NOT EXISTS parent_receivers (
    room TEXT NOT NULL, recipient TEXT NOT NULL, endpoint_id TEXT NOT NULL,
    pid INTEGER, state TEXT NOT NULL, detail TEXT, beat_at TEXT NOT NULL,
    PRIMARY KEY (room,recipient)
  )
`)

// 既存 DB（旧 vendor 列世代）は一度だけ harness 列を足して値を引き継ぐ。旧列は rollback 用に残す。
{
  const columns = db.prepare('PRAGMA table_info(members)').all().map((c) => c.name)
  if (!columns.includes('harness')) db.exec('ALTER TABLE members ADD COLUMN harness TEXT')
  if (!columns.includes('read_seq')) db.exec('ALTER TABLE members ADD COLUMN read_seq INTEGER')
  if (columns.includes('vendor')) db.exec('UPDATE members SET harness = vendor WHERE harness IS NULL')
  const receiptColumns = db.prepare('PRAGMA table_info(deliveries)').all().map(column => column.name)
  for (const column of ['queued_submission_id', 'accepted_at']) if (!receiptColumns.includes(column)) db.exec(`ALTER TABLE deliveries ADD COLUMN ${column} TEXT`)
  if (!receiptColumns.includes('receipt_revision')) db.exec('ALTER TABLE deliveries ADD COLUMN receipt_revision INTEGER NOT NULL DEFAULT 0')
  if (!receiptColumns.includes('receipt_endpoint_id')) db.exec('ALTER TABLE deliveries ADD COLUMN receipt_endpoint_id TEXT')
}

const MEMBER_COLUMNS = [
  'joined_at', 'harness', 'model', 'effort', 'roles', 'mission', 'delivery', 'observe',
  'aiterm_session_id', 'status', 'status_at', 'busy_since', 'pane_token_hint', 'usage_source',
  'pid', 'started_identity', 'argv_digest', 'identity_recorded_at', 'read_seq',
]
const MEMBER_JSON_COLUMNS = new Set(['roles', 'delivery', 'observe'])

function rowToMember(row) {
  const member = { name: row.name }
  for (const column of MEMBER_COLUMNS) {
    const value = row[column]
    if (value === null || value === undefined) continue
    member[column] = MEMBER_JSON_COLUMNS.has(column) ? JSON.parse(value) : value
  }
  // 旧読者（member.vendor を読む旧版 bridge/skill）向けの互換 mirror。正本は harness。
  if (member.harness !== undefined) member.vendor = member.harness
  return member
}
const listMembers = roomName => db.prepare('SELECT * FROM members WHERE room = ? ORDER BY joined_at').all(roomName).map(rowToMember)
const getMember = (roomName, name) => {
  const row = db.prepare('SELECT * FROM members WHERE room = ? AND name = ?').get(roomName, name)
  return row ? rowToMember(row) : null
}
function putMember(roomName, member) {
  const values = { room: roomName, name: member.name }
  for (const column of MEMBER_COLUMNS) {
    const value = member[column]
    values[column] = value === undefined || value === null ? null
      : MEMBER_JSON_COLUMNS.has(column) ? JSON.stringify(value) : value
  }
  db.prepare(`INSERT OR REPLACE INTO members (room, name, ${MEMBER_COLUMNS.join(', ')})
    VALUES (:room, :name, ${MEMBER_COLUMNS.map(c => `:${c}`).join(', ')})`).run(values)
}

// 旧形式（settings/role の重複欄・旧 vendor 欄）を canonical へ畳む。台帳には canonical だけを置く。
function normalizeMemberMeta(meta) {
  // read_seq はserver所有欄。正規経路（POST /messages の相乗りack）以外から書かせない（反証4）
  const { role, settings, vendor, read_seq: _readSeq, ...rest } = meta
  const out = { ...rest }
  if (out.roles === undefined && role) out.roles = [role]
  if (out.harness === undefined && vendor !== undefined) out.harness = vendor
  if (settings && typeof settings === 'object') {
    for (const key of ['harness', 'model', 'effort']) {
      if (out[key] === undefined && settings[key] !== undefined) out[key] = settings[key]
    }
    if (out.harness === undefined && settings.vendor !== undefined) out.harness = settings.vendor
  }
  for (const key of Object.keys(out)) if (out[key] === undefined) delete out[key]
  return out
}

// room 状態はプロセスが所有する（member 正本は上の SQLite、ログは append-only file）
const rooms = new Map() // name -> { seq, streams: Set<res> }

// archive 状態の正本は room dir 内の marker file。卓の teardown が付け、次の setup の
// member 登録が自動で外す。archived room は公開一覧（/api/rooms・トップページの主一覧）から
// 外れるだけで、ログ・member 台帳・個別ページはそのまま読める——過去卓の記録は消さない。
const archiveMarker = name => join(DATA, name, 'archived.json')
const isArchived = name => existsSync(archiveMarker(name))

// create=true は書込系だけが渡す。読み取りは room を作らない
function loadRoom(name, create = false) {
  const cached = rooms.get(name)
  if (cached) {
    if (create) mkdirSync(cached.dir, { recursive: true })
    return cached
  }
  const dir = join(DATA, name)
  if (create) mkdirSync(dir, { recursive: true })
  const logPath = join(dir, 'log.jsonl')
  const lines = existsSync(logPath) ? readFileSync(logPath, 'utf8').split('\n').filter(Boolean) : []
  const seq = lines.length
  // last_ts は summary 用。末尾行を1回 parse するだけ（既にこの読み出しで行数を数えているので追加I/Oはゼロ）。
  // 壊れた末尾行で throw すると loadRoom は全エンドポイントの入口なので巻き添えで死ぬ→null に落とす
  let lastTs = null
  if (lines.length) { try { lastTs = JSON.parse(lines.at(-1)).ts ?? null } catch { lastTs = null } }
  // 旧 members.json は一度だけ台帳へ取り込み、以後は台帳だけを正とする（file は .migrated へ退避）
  const membersPath = join(dir, 'members.json')
  if (existsSync(membersPath)) {
    const stored = Object.entries(JSON.parse(readFileSync(membersPath, 'utf8')))
    for (const [memberName, value] of stored) {
      if (getMember(name, memberName)) continue
      const meta = typeof value === 'string' ? { joined_at: value } : value
      putMember(name, { name: memberName, joined_at: meta.joined_at ?? new Date().toISOString(),
        ...normalizeMemberMeta(meta) })
    }
    renameSync(membersPath, `${membersPath}.migrated`)
  }
  const room = { name, dir, logPath, seq, last_ts: lastTs, streams: new Set() }
  rooms.set(name, room)
  return room
}

function readMessages(room, since = 0) {
  if (!existsSync(room.logPath)) return []
  return readFileSync(room.logPath, 'utf8').split('\n').filter(Boolean)
    .map(l => JSON.parse(l)).filter(m => m.seq > since)
}

const recipientError = (code, message) => ({
  schema: 'peertable.error.v1', code, message,
})

// ---- 実効状態の生成（決定101〜103）------------------------------------------------
// 実効稼働状態・bridge 健全性の判定は server がここで一度だけ行い、Web UI / MCP / script は
// 生成された欄を読むだけにする。閲覧面ごとの独自判定は同じ誤認（保存＝配達、静的一覧＝稼働）を再生産する。
// 既定 90 秒（bridge 心拍 30 秒の3倍）。env は repro が時間を縮めて実測するための入口（experiments/ 参照）
const AUTH_FAIL_FRESH_MS = 600_000   // 403 観測の表示保持。以後の正常心拍で即座に消える

// 書込 403 の観測記録。403 を返した server だけが「bridge が認証で書けていない」を確実に知る
// （bridge 側は書けないので自己申告できない）。`${room}/${kind}` -> 最終観測 epoch ms。
const authFailures = new Map()

// 403 になった書込がどの bridge のものかを request の形から分類する。分類できない 403 は記録しない
// （member 以外の一般書込の 403 を bridge 障害として表示しない）。
function classifyDeniedWrite(rest, body) {
  if (rest === 'bridges') { try { return JSON.parse(body).kind ?? null } catch { return null } }
  if (rest === 'deliveries') { try { return JSON.parse(body).route === 'parent_receiver' ? 'parent_receiver' : 'wakeup' } catch { return null } }
  if (rest === 'members') {
    try { return JSON.parse(body).usage_source === 'pane_status' ? 'seat_status' : null } catch { return null }
  }
  return null
}

const BRIDGE_KINDS = ['seat_status', 'wakeup', 'parent_receiver']
// 表示語彙はオーナー報告の障害名（status_bridge_down / wakeup_bridge_down / bridge_auth_failed）
const BRIDGE_LABEL = { seat_status: 'status', wakeup: 'wakeup', parent_receiver: 'parent_receiver' }
function bridgeHealth(roomName, now = Date.now()) {
  const out = {}
  for (const kind of BRIDGE_KINDS) {
    if (kind === 'parent_receiver') {
      const parents = listMembers(roomName).filter(member => member.delivery?.kind === 'parent_receiver')
      const endpoints = parents.map(member => {
        const row = db.prepare('SELECT * FROM parent_receivers WHERE room=? AND recipient=? AND endpoint_id=?').get(roomName, member.name, member.delivery.endpoint_id)
        const state = !row ? 'parent_receiver_unreported' : now - Date.parse(row.beat_at) >= STATUS_STALE_MS ? 'parent_receiver_down' : row.state
        return { recipient: member.name, endpoint_id: member.delivery.endpoint_id, state, beat_at: row?.beat_at ?? null, detail: row?.detail ?? null }
      })
      const authAt = authFailures.get(`${roomName}/${kind}`)
      out[kind] = { state: authAt !== undefined && now - authAt < AUTH_FAIL_FRESH_MS ? 'bridge_auth_failed' : endpoints.length && endpoints.every(endpoint => endpoint.state === 'armed') ? 'up' : endpoints.find(endpoint => endpoint.state !== 'armed')?.state ?? 'parent_receiver_unreported', endpoints }
      continue
    }
    const row = db.prepare('SELECT * FROM bridges WHERE room = ? AND kind = ?').get(roomName, kind)
    const beat = row ? Date.parse(row.beat_at) : null
    const authAt = authFailures.get(`${roomName}/${kind}`)
    if (authAt !== undefined && now - authAt < AUTH_FAIL_FRESH_MS && (beat === null || authAt > beat)) {
      out[kind] = { state: 'bridge_auth_failed', beat_at: row?.beat_at ?? null }
      continue
    }
    if (!row) { out[kind] = { state: `${BRIDGE_LABEL[kind]}_bridge_unreported`, beat_at: null }; continue }
    out[kind] = now - beat < STATUS_STALE_MS
      ? { state: kind === 'parent_receiver' && row.state !== 'armed' ? row.state : 'up', beat_at: row.beat_at, pid: row.pid, ...(kind === 'parent_receiver' ? { detail: row.detail } : {}) }
      : { state: `${BRIDGE_LABEL[kind]}_bridge_down`, beat_at: row.beat_at }
  }
  return out
}

function readActivityMessages(room) {
  if (!existsSync(room.logPath)) return { messages: [], readable: true }
  let readable = true
  const messages = []
  for (const line of readFileSync(room.logPath, 'utf8').split('\n').filter(Boolean)) {
    try { messages.push(JSON.parse(line)) } catch { readable = false }
  }
  return { messages, readable }
}
// ---- 配送状態の導出（決定102）-----------------------------------------------------
// receipt（wakeup-bridge の実投入記録）が正。無い宛先は member 台帳と bridge 台帳から
// pending / seat_unavailable / bridge_unavailable を導出する。room_saved だけでは配達と言わない。
// serverの配達計画。実送信候補はwakeup-delivery.mjsの別policyで判定する。
function deliveryPlanFor(roomName, msg, bridges) {
  const members = new Map(listMembers(roomName).map(m => [m.name, m]))
  const recipients = Array.isArray(msg.to_names) ? msg.to_names
    : msg.to === 'all' ? [...members.keys()].filter(n => n !== msg.from)
      : typeof msg.to === 'string' && msg.to.length > 0 ? [msg.to] : []
  const out = {}
  for (const name of recipients) {
    const receipt = db.prepare('SELECT * FROM deliveries WHERE room = ? AND seq = ? AND recipient = ?')
      .get(roomName, msg.seq, name)
    if (receipt) {
      out[name] = { state: receipt.result, ...(receipt.reason ? { reason: receipt.reason } : {}), at: receipt.at,
        ...(receipt.queued_submission_id ? { queued_submission_id: receipt.queued_submission_id } : {}), ...(receipt.accepted_at ? { accepted_at: receipt.accepted_at } : {}),
        ...(receipt.receipt_revision ? { receipt_revision: receipt.receipt_revision } : {}) }
      continue
    }
    const member = members.get(name)
    if (!member) { out[name] = { state: 'seat_unavailable', reason: 'member_not_found' }; continue }
    if (isParentMember(member)) { out[name] = { state: 'pending', reason: `${member.delivery.kind}経由` }; continue }
    if (!isTuiDeliveryTarget(member)) { out[name] = { state: 'seat_unavailable', reason: 'no_delivery_route' }; continue }
    if (bridges.wakeup.state !== 'up') { out[name] = { state: 'bridge_unavailable', reason: bridges.wakeup.state }; continue }
    out[name] = { state: 'pending' }
  }
  return out
}

const WAITING_WORDS = ['待機する', '待機します', '待機。']

function parentName(room) {
  return listMembers(room.name).find(isParentMember)?.name
}

// `all` は room 全体、名前は DM、配列は明示した複数人宛。いずれも同じ通常発言である。
function normalizeAudience(to, toNames) {
  const list = Array.isArray(to) ? to : Array.isArray(toNames) ? toNames : null
  if (list === null) {
    if (typeof to !== 'string' || to.length === 0) return {
      error: recipientError('RECIPIENT_REQUIRED', 'recipient_required'),
    }
    return { to, to_names: null }
  }
  if (!list.every(n => typeof n === 'string' && n.length > 0 && n !== 'all')) return {
    error: recipientError('RECIPIENT_INVALID', 'recipient_list_invalid'),
  }
  const names = [...new Set(list)]
  if (names.length === 0) return {
    error: recipientError('EXPLICIT_RECIPIENT_REQUIRED', 'recipient_list_empty'),
  }
  if (names.length === 1) return { to: names[0], to_names: null }
  return { to: null, to_names: names }
}

// SSE の member イベントで押し込む欄。閲覧者が気づく欄だけに絞る（POST /members 参照）。
// roles は配列なので JSON 比較で差分を見る
const MEMBER_EVENT_FIELDS = ['status', 'busy_since', 'harness', 'model', 'effort', 'roles', 'mission', 'delivery']
const memberFieldChanged = (before, after) =>
  MEMBER_EVENT_FIELDS.some(f => JSON.stringify(before?.[f] ?? null) !== JSON.stringify(after?.[f] ?? null))

// room ログへは書かない・system 発言も出さない稼働状態の push。post() とは別の経路
function emitMember(room, name, meta) {
  const chunk = `event: member\ndata: ${JSON.stringify({ name, ...meta })}\n\n`
  for (const res of room.streams) res.write(chunk)
}

function post(room, from, to, body, toNames = null, extra = null) {
  const msg = {
    seq: ++room.seq, ts: new Date().toISOString(), from, body,
    ...(to === null ? {} : { to }),
    ...(toNames ? { to_names: toNames } : {}),
    ...(extra ?? {}),
  }
  appendFileSync(room.logPath, JSON.stringify(msg) + '\n')
  room.last_ts = msg.ts // 正本へ書けてから更新する
  const chunk = `data: ${JSON.stringify(msg)}\n\n`
  for (const res of room.streams) res.write(chunk)
  return msg
}

// 読み取り系だけ越境許可（Lattice 工程表ページからの probe fetch 用）。書込系には付けず OPTIONS も持たないので、
// ブラウザからの越境書込は成立しない＝読み取り専用の公開面（決定42）は変わらない
const CORS = { 'Access-Control-Allow-Origin': '*' }

const json = (res, code, obj, headers) => { res.writeHead(code, { 'Content-Type': 'application/json', ...headers }); res.end(JSON.stringify(obj)) }
// UTF-8の途中でHTTP chunkが切れても、stream decoderが次の断片まで保持する。
const readBody = req => new Promise(r => { let b = ''; req.setEncoding('utf8'); req.on('data', c => (b += c)); req.on('end', () => r(b)) })

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const seg = url.pathname.split('/').filter(Boolean)

  // API: /api/rooms — 公開されている全room名。状態は既存のroom別summaryから読む。
  if (req.method === 'GET' && seg.length === 2 && seg[0] === 'api' && seg[1] === 'rooms') {
    const allRooms = readdirSync(DATA, { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name)
      .sort((a, b) => a.localeCompare(b))
    // rooms は現役卓だけ。archived を混ぜると、公開トップの live 窓が「最後に配達失敗が
    // 流れた死卓」を最新活動として選び続ける（2026-08-30 実測）。archived は別欄で返す
    return json(res, 200, {
      schema: 'peertable.rooms.v1',
      rooms: allRooms.filter(name => !isArchived(name)),
      archived: allRooms.filter(isArchived),
    }, CORS)
  }

  // API: /api/<room>/...
  if (seg[0] === 'api' && seg[1]) {
    const room = loadRoom(seg[1], req.method !== 'GET')
    const rest = seg.slice(2).join('/')

    if (req.method === 'GET' && rest === 'messages')
      return json(res, 200, { messages: readMessages(room, Number(url.searchParams.get('since') ?? 0)) }, CORS)

    if (req.method === 'GET' && rest === 'members') {
      const now = Date.now()
      const bridges = bridgeHealth(room.name, now)
      const activityLog = readActivityMessages(room)
      return json(res, 200, {
        members: listMembers(room.name).map(m => {
          const effective = effectiveStatus(m, bridges, now)
          return { ...m, ...effective, ...memberActivity(m, effective, activityLog) }
        }),
        bridges,
        capabilities: {
          member_observation_v1: true, member_ledger_v1: true,
          effective_status_v1: true, member_activity_v1: true, delivery_receipt_v1: true,
        },
      }, CORS)
    }

    // 配送状態の照会（決定102）。receipt が正・無い宛先は台帳から導出
    if (req.method === 'GET' && rest === 'deliveries') {
      const seqParam = Number(url.searchParams.get('seq'))
      if (!Number.isSafeInteger(seqParam) || seqParam <= 0) return json(res, 400, { error: 'seq_required' }, CORS)
      const msg = readMessages(room, seqParam - 1).find(m => m.seq === seqParam)
      if (!msg) return json(res, 404, { error: 'message_not_found' }, CORS)
      return json(res, 200, {
        schema: 'peertable.delivery.v1', seq: seqParam, room_saved: true,
        delivery: deliveryPlanFor(room.name, msg, bridgeHealth(room.name)),
      }, CORS)
    }

    // 単独 member の読み出し。席の attach 入力・診断はここから取る（席fileは廃止・台帳が唯一の正）
    if (req.method === 'GET' && seg[2] === 'members' && seg[3]) {
      const member = getMember(room.name, decodeURIComponent(seg[3]))
      if (!member) return json(res, 404, { error: 'member_not_found' }, CORS)
      return json(res, 200, { member }, CORS)
    }

    if (req.method === 'GET' && rest === 'summary')
      return json(res, 200, {
        schema: 'peertable.summary.v1', room: room.name, seq: room.seq, last_ts: room.last_ts, member_count: listMembers(room.name).length,
      }, CORS)

    if (req.method === 'GET' && rest === 'events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', ...CORS })
      res.write(`: connected seq=${room.seq}\n\n`)
      room.streams.add(res)
      // 心拍。TCP が半開きで死ぬと onerror も発火しないので、client が「途絶」を検知できる signal を送り続ける。
      // コメント行では EventSource から見えないため、名前付き event にする
      const beat = setInterval(() => res.write(`event: ping\ndata: ${room.seq}\n\n`), HEARTBEAT_MS)
      req.on('close', () => { clearInterval(beat); room.streams.delete(res) })
      return
    }

    // 書込系。TOKEN 設定時は一致を要求する（外部公開設置のための最小ゲート）
    const body = await readBody(req)
    if ((TOKEN !== null || TOKEN_SHA256 !== null) && !tokenOk(req.headers['x-peertable-token'] ?? url.searchParams.get('token'))) {
      // bridge 由来と分類できる 403 は観測として残し、実効表示 bridge_auth_failed の根拠にする（決定103）。
      // 403 を返す server だけが「bridge が認証で書けていない」を確実に知る——状態点が黙って消える形にしない
      const deniedKind = classifyDeniedWrite(rest, body)
      if (deniedKind !== null && BRIDGE_KINDS.includes(deniedKind)) authFailures.set(`${room.name}/${deniedKind}`, Date.now())
      return json(res, 403, { error: 'token_required' })
    }

    if (req.method === 'POST' && rest === 'messages') {
      const { from, to, to_names: toNames, body: text, read_seq: readSeq } = JSON.parse(body)
      // 読了ack（2026-08-25）: 席のclientがread_unreadで取得済みの最終seqを、次の自分の投稿に
      // 相乗りで申告する。「読んだ後にターンが生きて投稿まで到達した」が読了の証明であり、
      // read_unread直後のturn死でメッセージが失われる形（読んだ扱いだが未処理）を作らない。
      // 単調増加のみ受理。wakeup-bridgeは注入直前にこの値を照会し、申告済みseq以下を再配達しない。
      if (Number.isSafeInteger(readSeq) && readSeq > 0 && typeof from === 'string' && from.length > 0) {
        db.prepare('UPDATE members SET read_seq = MAX(COALESCE(read_seq, 0), ?) WHERE room = ? AND name = ?')
          .run(readSeq, room.name, from)
      }
      // 本文が無ければ **書かずに 400**。ここを素通しにすると `JSON.stringify` が欄ごと落として、
      // append-only の正本へ**本文の無い行**が入る——しかも送信側には 200 と seq が返るので
      // 「送れた」と表示される（2026-08-08 に本番で2件実測。消せない）
      if (typeof text !== 'string') return json(res, 400, { error: 'body_required' })
      const waiting = WAITING_WORDS.some(word => text.includes(word))
      const audience = normalizeAudience(waiting ? parentName(room) : to, waiting ? null : toNames)
      if (audience.error) return json(res, 400, audience.error)
      const saved = post(room, from, audience.to, text, audience.to_names)
      // 保存と配達は別の事実（決定102）。応答は room_saved と宛先別 delivery の二段で返し、
      // delivered は wakeup-bridge の投入成立 receipt だけが作る。sent の一語で両者を混ぜない
      return json(res, 200, { ...saved, room_saved: true, delivery: deliveryPlanFor(room.name, saved, bridgeHealth(room.name)) })
    }
    // 卓の解散（teardown）が room を公開一覧から外す。復活は下の members 登録が自動で行う
    if (req.method === 'POST' && rest === 'archive') {
      writeFileSync(archiveMarker(room.name), JSON.stringify({ archived_at: new Date().toISOString() }) + '\n')
      return json(res, 200, { ok: true })
    }
    if (req.method === 'DELETE' && rest === 'archive') {
      rmSync(archiveMarker(room.name), { force: true })
      return json(res, 200, { ok: true })
    }
    // bridge 心拍（決定103）。seat-status / wakeup が 30 秒ごとに送る。正常心拍は 403 観測を消す
    if (req.method === 'POST' && rest === 'bridges') {
      const { kind, pid, state, detail, recipient, endpoint_id } = JSON.parse(body)
      if (kind === 'parent_receiver') {
        const parent = listMembers(room.name).find(member => member.name === recipient)
        if (parent?.delivery?.kind !== 'parent_receiver' || parent.delivery.endpoint_id !== endpoint_id) return json(res, 409, { code: 'PARENT_ENDPOINT_SUPERSEDED', error: 'parent_endpoint_superseded' })
        db.prepare(`INSERT OR REPLACE INTO parent_receivers (room,recipient,endpoint_id,pid,state,detail,beat_at) VALUES (?,?,?,?,?,?,?)`).run(room.name, recipient, endpoint_id, pid ?? null, state ?? 'failed', detail ?? null, new Date().toISOString())
        authFailures.delete(`${room.name}/parent_receiver`)
        return json(res, 200, { ok: true })
      }
      if (typeof kind !== 'string' || kind.length === 0) return json(res, 400, { error: 'kind_required' })
      db.prepare(`INSERT OR REPLACE INTO bridges (room, kind, pid, state, detail, beat_at)
        VALUES (?, ?, ?, ?, ?, ?)`).run(room.name, kind, pid ?? null, state ?? 'running', detail ?? null, new Date().toISOString())
      authFailures.delete(`${room.name}/${kind}`)
      return json(res, 200, { ok: true })
    }
    // archive teardown はroomと会話ログを残すため、停止済みbridge台帳だけを消す。
    // 消さないと空のarchive roomへstatus_bridge_down警告が恒久表示される。
    if (req.method === 'DELETE' && rest === 'bridges') {
      db.prepare('DELETE FROM bridges WHERE room = ?').run(room.name)
      db.prepare('DELETE FROM parent_receivers WHERE room = ?').run(room.name)
      for (const kind of BRIDGE_KINDS) authFailures.delete(`${room.name}/${kind}`)
      return json(res, 200, { ok: true })
    }
    // 配送 receipt（決定102）。書き手は wakeup-bridge だけ。同じ (seq, recipient) は最新で上書き
    // （seat_unavailable → 再試行成功 delivered の遷移を残すため）
    if (req.method === 'POST' && rest === 'deliveries') {
      const { seq: recSeq, recipient, result, reason, queued_submission_id, accepted_at, route, endpoint_id, receipt_revision } = JSON.parse(body)
      if (!Number.isSafeInteger(recSeq) || recSeq <= 0) return json(res, 400, { error: 'seq_required' })
      if (typeof recipient !== 'string' || recipient.length === 0) return json(res, 400, { error: 'recipient_required' })
      if (queued_submission_id !== undefined && queued_submission_id !== null && (typeof queued_submission_id !== 'string' || !queued_submission_id)) return json(res, 400, { code: 'PARENT_QUEUE_ACCEPTANCE_INVALID' })
      if (accepted_at !== undefined && accepted_at !== null && (typeof accepted_at !== 'string' || !Number.isFinite(Date.parse(accepted_at)))) return json(res, 400, { code: 'PARENT_QUEUE_ACCEPTANCE_INVALID' })
      const parent = getMember(room.name, recipient)
      const nativeReceipt = route === 'parent_receiver' || parent?.delivery?.kind === 'parent_receiver'
      if (nativeReceipt) {
        if (parent?.delivery?.kind !== 'parent_receiver' || parent.delivery.endpoint_id !== endpoint_id) return json(res, 409, { code: 'PARENT_ENDPOINT_SUPERSEDED', error: 'parent_endpoint_superseded' })
        if (!Number.isSafeInteger(receipt_revision) || receipt_revision <= 0) return json(res, 400, { code: 'PARENT_RECEIPT_REVISION_INVALID' })
      }
      if (!['delivered', 'pending', 'seat_unavailable', 'bridge_unavailable', 'failed', 'unknown'].includes(result))
        return json(res, 400, { error: 'result_invalid' })
      const previous = db.prepare('SELECT * FROM deliveries WHERE room=? AND seq=? AND recipient=?').get(room.name, recSeq, recipient)
      if ((queued_submission_id && previous?.queued_submission_id && queued_submission_id !== previous.queued_submission_id)
          || (accepted_at && previous?.accepted_at && accepted_at !== previous.accepted_at)) return json(res, 409, { schema: 'peertable.error.v1', code: 'PARENT_QUEUE_ACCEPTANCE_CONFLICT', error: 'queue_acceptance_conflict' })
      if (nativeReceipt && previous?.receipt_endpoint_id && previous.receipt_endpoint_id !== endpoint_id) return json(res, 409, { code: 'PARENT_RECEIPT_GENERATION_CONFLICT' })
      // 状態の優劣で固定せず、所有spoolの更新順を使う。unknownの公式証拠による解消も新revisionで受ける。
      if (nativeReceipt && previous && receipt_revision < previous.receipt_revision) return json(res, 200, { ok: true, stale: true, receipt_revision: previous.receipt_revision })
      if (nativeReceipt && previous && receipt_revision === previous.receipt_revision && (previous.result !== result || previous.reason !== (reason ?? null))) return json(res, 409, { code: 'PARENT_RECEIPT_REVISION_CONFLICT' })
      db.prepare(`INSERT INTO deliveries (room, seq, recipient, result, reason, at, queued_submission_id, accepted_at, receipt_revision, receipt_endpoint_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(room,seq,recipient) DO UPDATE SET
        result=excluded.result,reason=excluded.reason,at=excluded.at,
        queued_submission_id=COALESCE(deliveries.queued_submission_id,excluded.queued_submission_id),
        accepted_at=COALESCE(deliveries.accepted_at,excluded.accepted_at),
        receipt_revision=excluded.receipt_revision,receipt_endpoint_id=excluded.receipt_endpoint_id`)
        .run(room.name, recSeq, recipient, result, reason ?? null, new Date().toISOString(), queued_submission_id ?? null, accepted_at ?? null, nativeReceipt ? receipt_revision : 0, nativeReceipt ? endpoint_id : null)
      return json(res, 200, { ok: true })
    }
    if (req.method === 'POST' && rest === 'members') {
      const { name, ...meta } = JSON.parse(body)
      // 素性（harness/model/effort/role）や稼働状態は、名前以外の欄をそのまま任意欄として持つ。
      // **渡された欄だけ更新し、渡されなかった欄は既存を保つ**——席の client は `{name}` だけで
      // 登録するので、これが無いと再接続のたびに素性が消える。`joined_at` は最初の登録を保つ。
      // observe:null は「取れなかった」であって「記述子を消せ」ではない。上書きすると
      // wakeup-bridge が席を飛ばす（2026-08-20 なぎ）。
      const normalized = normalizeMemberMeta(meta)
      const known = getMember(room.name, name)
      if (normalized.observe == null && known?.observe) delete normalized.observe
      const merged = { name, joined_at: known?.joined_at ?? new Date().toISOString(), ...known, ...normalized }
      putMember(room.name, merged)
      // 同じ room 名で次の卓が立ったら archive を自動解除する。setup も席の client も
      // member 登録から始まるので、ここが「卓が現役へ戻った」の実測点になる
      rmSync(archiveMarker(room.name), { force: true })
      // **system 発言は本当に新規の時だけ**。欄の更新で「参加した」を流すと、状態を数秒ごとに
      // 送る消費者が卓の全席を起こし続ける（既存メンバーへの再 POST で実測・room [285]）
      if (!known) post(room, 'system', name, `${name} が参加した`)
      // 閲覧者が気づく欄が変わった時だけ member イベントを流す。status_at（心拍のたび必ず変わる）と
      // pane_token_hint（作業中に刻み変わる）は対象外——含めると数秒ごとに再描画が走り稼働アニメがちらつく
      else if (memberFieldChanged(known, merged))
        emitMember(room, name, merged)
      return json(res, 200, { ok: true })
    }
    if (req.method === 'DELETE' && seg[2] === 'members' && seg[3]) {
      db.prepare('DELETE FROM members WHERE room = ? AND name = ?').run(room.name, decodeURIComponent(seg[3]))
      return json(res, 200, { ok: true })
    }
    if (req.method === 'DELETE' && seg.length === 2) {
      for (const s of room.streams) s.end()
      rooms.delete(room.name); rmSync(room.dir, { recursive: true, force: true })
      db.prepare('DELETE FROM members WHERE room = ?').run(room.name)
      db.prepare('DELETE FROM bridges WHERE room = ?').run(room.name)
      db.prepare('DELETE FROM parent_receivers WHERE room = ?').run(room.name)
      db.prepare('DELETE FROM deliveries WHERE room = ?').run(room.name)
      return json(res, 200, { ok: true })
    }
    return json(res, 404, { error: 'not_found' })
  }

  // UI: / は room 一覧、/<room> はライブビュー
  if (req.method === 'GET' && seg.length === 0) {
    const list = readdirSync(DATA, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    return res.end(INDEX(list.filter(name => !isArchived(name)), list.filter(isArchived)))
  }
  if (req.method === 'GET' && seg.length === 1) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    return res.end(UI(seg[0], HEARTBEAT_MS))
  }
  json(res, 404, { error: 'not_found' })
}).listen(PORT, () => console.error(`peertable room server on :${PORT} (data: ${DATA})`))
