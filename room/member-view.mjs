import { isParentMember } from './parent-kind.mjs'

export const STATUS_STALE_MS = Number(process.env.PEERTABLE_STATUS_STALE_MS ?? 90_000)

export function effectiveStatus(member, bridges, now = Date.now()) {
  const statusBridge = bridges.seat_status.state
  if (!member.status_at) {
    return {
      status_effective: 'unknown',
      status_reason: statusBridge === 'up' ? 'status_unreported' : statusBridge,
      status_age_ms: null,
    }
  }
  const age = now - Date.parse(member.status_at)
  if (age < STATUS_STALE_MS) return { status_effective: member.status, status_reason: 'fresh', status_age_ms: age }
  return {
    status_effective: 'unknown',
    status_reason: statusBridge === 'up' ? 'status_heartbeat_stale' : statusBridge,
    status_age_ms: age,
  }
}

const ACTIVITY_PREFIX = /^\[(?:次の行動|claim|引受|作業中)\]\s*/i
function compactActivity(body) {
  const plain = String(body).replace(ACTIVITY_PREFIX, '').replace(/\s+/g, ' ').trim()
  const chars = [...plain]
  return chars.length <= 120 ? plain : `${chars.slice(0, 119).join('')}…`
}

export function memberActivity(member, effective, activityLog) {
  const status = effective.status_effective
  if (status === 'idle') return { activity_text: '待機中', activity_at: null }
  if (status === 'dead') return { activity_text: 'セッション停止', activity_at: null }
  if (status === 'blocked') return { activity_text: '承認操作待ち', activity_at: null }
  if (status !== 'busy') return { activity_text: '稼働状態を確認できません', activity_at: null }
  for (let index = activityLog.messages.length - 1; index >= 0; index--) {
    const message = activityLog.messages[index]
    if (message.from !== member.name || typeof message.body !== 'string' || !ACTIVITY_PREFIX.test(message.body)) continue
    const text = compactActivity(message.body)
    if (text) return { activity_text: text, activity_at: message.ts ?? null }
  }
  if (!activityLog.readable) return { activity_text: '作業情報を取得できません', activity_at: null }
  return { activity_text: '作業内容未報告', activity_at: null }
}

export function isTuiDeliveryTarget(member) {
  if (!member || isParentMember(member)) return false
  const hasPane = Boolean(member.aiterm_session_id || member.observe?.aiterm_session_id || member.observe?.tmux_target)
  const harness = member.harness ?? member.vendor
  return hasPane || harness === 'codex' || harness === 'grok'
}
