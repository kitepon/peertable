import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PKG_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

// --- diagnostics（決定45 の契約。read-only。呼ばれた時だけ走る）-------------------------
// checks の値は契約どおり状態そのもの（pass / fail / not_applicable / unverified）。
// 外部 adapter が exact allowlist で検証するため JSON へ理由を混ぜず、理由は人間可読出力に出す。
export async function runDiagnostics(asJson, mcpVersion) {
  const checks = {}
  const why = {}
  const run = async (name, fn) => {
    try {
      const [status, reason] = await fn()
      checks[name] = status
      why[name] = reason
    } catch (e) {
      checks[name] = 'unverified'
      why[name] = `判定不能: ${e.message}`
    }
  }

  let pkg = null
  let pkgError = null
  try {
    pkg = JSON.parse(readFileSync(join(PKG_ROOT, 'package.json'), 'utf8'))
  } catch (e) {
    pkgError = e
  }
  const needPkg = () => {
    if (!pkg) throw pkgError
    return pkg
  }

  await run('version_consistency', () => {
    const v = needPkg().version
    return v === mcpVersion
      ? ['pass', `package.json と client.mjs がどちらも ${v}`]
      : ['fail', `package.json=${v} / client.mjs=${mcpVersion} で食い違っている`]
  })

  await run('bin_integrity', () => {
    const bins = Object.entries(needPkg().bin ?? {})
    if (!bins.length) throw new Error('package.json に bin が無い')
    const broken = bins.filter(([, rel]) => {
      const p = join(PKG_ROOT, rel)
      if (!existsSync(p)) return true
      return !readFileSync(p, 'utf8').startsWith('#!')
    })
    return broken.length
      ? ['fail', `不在または shebang 無し: ${broken.map(([n]) => n).join(', ')}`]
      : ['pass', `${bins.map(([n]) => n).join(' / ')} が存在し shebang を持つ`]
  })

  await run('node_runtime', () => {
    const want = needPkg().engines?.node
    const min = /^>=\s*(\d+)/.exec(want ?? '')
    if (!min) throw new Error(`engines.node を解釈できない: ${want}`)
    const major = Number(process.version.slice(1).split('.')[0])
    return major >= Number(min[1])
      ? ['pass', `${process.version} が ${want} を満たす`]
      : ['fail', `${process.version} は ${want} を満たさない`]
  })

  await run('skill_bundle', () => {
    const required = [
      'SKILL.md',
      'scripts/setup.sh',
      'scripts/teardown.sh',
      'scripts/external-pane.mjs',
      'scripts/launch-seat.sh',
      'scripts/resolve-seat-placement.mjs',
      'scripts/cli.mjs',
      'scripts/install-skill.mjs',
      'scripts/project-scaffold.mjs',
      'scripts/project-runtime.mjs',
      'scripts/legacy-entry.mjs',
      'scripts/launch-seat.mjs',
      'scripts/leave-seat.mjs',
      'scripts/change-seat.mjs',
      'scripts/teardown.mjs',
      'scripts/doctor.mjs',
      'scripts/room-api.mjs',
      'scripts/aiterm-client.mjs',
      'scripts/seat-session.mjs',
      'scripts/seat-observer.mjs',
      'scripts/seat-approval.mjs',
      'scripts/seat-identity.mjs',
      'scripts/pid-alive.mjs',
      'scripts/parent-watch.mjs',
      'scripts/parent-watch-logic.mjs',
      // 親への配送（Aitermと同じ方式）。hook入口と背景受信が欠けると、親へ届かない
      'scripts/parent-steer.mjs',
      'scripts/peertable-parent-codex-hook.mjs',
      'scripts/peertable-parent-claude-hook.mjs',
      'scripts/peertable-parent-cursor-hook.mjs',
      'scripts/peertable-parent-receive.mjs',
      'scripts/seat-credential.mjs',
      'scripts/ensure-room-mcp.mjs',
      // 既存卓の現行tree同期とteardownのblock単位所有。resume／teardownから呼ぶため一体で必須
      'scripts/room-mcp-config.mjs',
      'scripts/upgrade-team-assets.sh',
      'scripts/upgrade-team-assets.mjs',
      'scripts/remove-managed-room-mcp.mjs',
      'scripts/bridge-record-live.mjs',
      'scripts/leave-seat.sh',
      'scripts/change-seat.sh',
      'scripts/set-mission.sh',
      'scripts/post-message.mjs',
      // effort 専用の互換入口。change-seat.sh へ委譲するので、どちらが欠けても席設定変更が死ぬ
      'scripts/change-effort.sh',
      'scripts/make-plan-input.mjs',
      'scripts/parent-join.sh',
      'scripts/wakeup-bridge.mjs',
      'scripts/wakeup-delivery.mjs',
      'scripts/seat-status-bridge.mjs',
      'scripts/ensure-bridge.sh',
      'scripts/ensure-project-runtime.sh',
      'scripts/ensure-project-runtime.mjs',
      'scripts/ensure-bridge.mjs',
      'scripts/runtime-launch-command.mjs',
      'scripts/runtime-digest.mjs',
      'scripts/alarm-bridge.mjs',
      'scripts/alarm-set.sh',
      'scripts/alarm-write.mjs',
      'scripts/alarm-condition.mjs',
      'scripts/grok-seat-config.mjs',
      // 円卓開始ゲートと既存 room の正規 resume 入口（決定104・105）。欠けると親の依頼確定と再稼働が手作業へ戻る
      'scripts/kickoff-gate.mjs',
      'scripts/resume.sh',
      // teardown の archive（＝解散・既定）が呼ぶ。欠けるとログの写しが取れない
      'scripts/archive-room-log.py',
      'templates/gen-plan.mjs',
      'templates/done.sh',
      'templates/independence-refresh.sh',
      'templates/parent.md',
      'templates/charter.md',
      'templates/member.md',
      'templates/member-standalone.md',
      'templates/tasks.md',
      'templates/mcp.json',
    ]
    const missing = required.filter(f => !existsSync(join(PKG_ROOT, 'skill', f)))
    return missing.length
      ? ['fail', `skill/ に不足: ${missing.join(', ')}`]
      : ['pass', `必須 ${required.length} ファイルが揃っている`]
  })

  await run('room_reachability', async () => {
    const url = process.env.PEERTABLE_URL
    if (!url) return ['not_applicable', 'PEERTABLE_URL 未設定（npm 単体利用の平常状態）']
    try {
      const res = await fetch(`${url}/`, { signal: AbortSignal.timeout(3000) })
      return res.ok
        ? ['pass', `${url}/ が ${res.status} を返した`]
        : ['fail', `${url}/ が ${res.status} を返した`]
    } catch (e) {
      // 到達しないことは判定不能ではなく確定した fail（unverified へ丸めない）
      return ['fail', `${url}/ へ到達できない: ${e.message}`]
    }
  })

  const values = Object.values(checks)
  const overall = values.includes('unverified') ? 'unverified'
    : values.includes('fail') ? 'not_ready'
      : 'ready'

  const report = {
    schema: 'peertable.native_factory_diagnostics.v1',
    product: { name: pkg?.name ?? 'peertable', version: pkg?.version ?? null },
    checks,
    overall,
  }
  if (asJson) {
    console.log(JSON.stringify(report))
  } else {
    console.log(`peertable ${report.product.version ?? '(version 不明)'} — ${overall}`)
    for (const [name, status] of Object.entries(checks)) console.log(`  ${status.padEnd(15)} ${name}: ${why[name]}`)
  }
  return overall === 'ready' ? 0 : 1
}
