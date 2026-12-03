# 現行実コードからの初期機能図

対象base: `ab7474518da50e02e2e18fb5b62a92969b78a456`。Sol Highで読んだ実装を記録する初期図。既存READMEのメンバー/親/room/閲覧/Lattice/gitの関係を再利用し、内部を詳しくした。図はまだ描画・可読性確認前。[調査台帳](coverage.md)の未読を、調査済み・検証済みに数えない。設計・コード変更はまだ行っていない。

## 全体と状態の所有

```mermaid
flowchart TB
  User["利用者 / 公式AIハーネス"] -->|"引数・MCP要求"| Entry["CLI / room MCP / 親MCP"]
  Entry -->|"project指定と所有記録"| Lifecycle["setup / resume / launch / change / leave / teardown"]
  Entry -->|"発言・読取・受付照会"| Room["room server: HTTP境界"]
  Lifecycle -->|"生成物・管理設定"| Team[("project .team / 管理MCP設定")]
  Lifecycle -->|"公開MCPと構造化receipt"| Aiterm["外部: Aiterm"]
  Lifecycle -->|"ready・digest確認"| Bridges["alarm / seat-status / wakeup"]
  Bridges -->|"発言・状態・配達receipt"| Room
  Bridges -->|"公開観測・入力"| Aiterm
  Room -->|"会話の追記"| Log[("room log.jsonl")]
  Room -->|"member / bridge / delivery"| DB[("room.db: SQLite")]
  Room -->|"HTTP + SSE"| View["ブラウザ閲覧 / MCP読取"]
  Room -->|"原文・seq / SSE追従"| Parent["親watcher / ParentSpool"]
  Parent -->|"channel本文・受取状況"| Steer["外部: aiterm-steer-delivery"]
  Parent -->|"受付/出力receiptとhealth"| Room
  Parent -->|"cursor・本文・成否不明"| Spool[(".team/parent-delivery / global索引")]
  Bridges -->|"任意の工程照会"| Lattice["外部: Lattice公開CLI"]
  Lifecycle -->|"成果着地確認・外部pane"| Lattice
  Release["npm配布 / room配備・復旧"] -->|"codeとimage"| Entry
  Release -->|"受入済履歴 / archive"| Retention[("image-retention / QNAP")]
  Git["git成果物"] --- Lifecycle
```

| 機能 | 入口・実装 |
| --- | --- |
| CLI | `skill/scripts/cli.mjs` のcommand分岐。旧shell入口は `legacy-entry.mjs` が引数だけを翻訳 |
| room/MCP・親MCP | `room/server.mjs`、`room/client.mjs`、`room/parent-client.mjs:runParentClient` |
| projectと席 | `project-runtime.mjs:setupProject/resumeProject`、`launch-seat.mjs:launchSeat`、`change-seat.mjs:changeSeat`、`leave-seat.mjs:leaveSeat`、`teardown.mjs:teardownProject`（以上skill/scripts） |
| 公開依存境界 | `aiterm-client.mjs:AitermClient`、`room-api.mjs:RoomApi`、`parent-steer.mjs`、`seat-usage.mjs:resolveLatticeInvocation/resolveLatticeExecutable` |

会話の内容はログ、member/receiptはroom DBが正本。`.team/setup-state.json`は生成物・接続の所有記録。通常席のheldと親spoolは、再送判断・未確定本文を保持する運用記録であり、task状態の第二台帳ではない。

## room保存・状態・閲覧

```mermaid
flowchart TD
  Req["HTTP request"] --> Load["loadRoom: room/cache・旧member移行"]
  Load --> Kind{"読取 / 書込"}
  Kind -->|"GET"| Read["messages / members / deliveries / summary"]
  Read --> Derive["bridgeHealth / effectiveStatus / memberActivity / deliveryPlanFor"]
  Derive --> Reply["JSON応答: 保存と配達を別表示"]
  Kind -->|"書込"| Auth{"token照合"}
  Auth -->|"不一致"| Denied["403 / bridge認証失敗の観測"]
  Auth -->|"一致"| Validate["本文・宛先・receipt世代の検証"]
  Validate -->|"入力拒否"| Invalid["400 / 409 を呼出し元へ"]
  Validate -->|"発言"| Append["post: log.jsonlへ同期追記"]
  Append -->|"保存成立後"| Push["SSE発言 / room_saved応答"]
  Validate -->|"台帳更新"| SQLite["member/bridge/receiptをSQLiteへ保存"]
  SQLite -->|"表示対象の変更"| MemberEvent["SSE memberイベント"]
  Push --> Catch["ブラウザ apply / catchUp"]
  MemberEvent --> Refresh["refreshMembers: 150ms抑制と定期取得"]
  Catch --> DOM["render: DOMを更新 / seqで重複抑制"]
  Refresh --> DOM
  SSE["GET events: stream + 25秒ping"] -->|"切断"| Close["timer解除・stream集合から除去"]
  SSE -->|"無音 / head差分"| Reconnect["ブラウザ再接続・messages差分取得"]
  Reconnect --> Catch
```

| 責任 | ファイル・関数と失敗/停止 |
| --- | --- |
| 保存と台帳 | `room/server.mjs:loadRoom/readMessages/post/putMember/normalizeMemberMeta`。JSONLとDBは別操作。全体を一つのtransactionと見なさない。JSON parse/I/O例外に統一されたHTTPエラー変換はなく、現状をそのまま維持する |
| 状態/配達表示 | 同 `bridgeHealth/effectiveStatus/memberActivity/deliveryPlanFor`。欠測/古い報告をunknownへ。親receiptはendpoint/revision照合、queue受付IDを保持。保存だけでdeliveredを生成しない |
| 購読/画面 | 同 `UI/INDEX` 内の `connect/catchUp/apply/render/refreshMembers`。描画はHTTP保存の同期完了条件ではない。SSE再接続は画面のseq差分取得を伴う |
| 通常席MCP | `room/client.mjs` のhandler、`subscribe/observeSelf`。`read_unread`だけcursor/ackSeqを更新し、次のpostがackを相乗り。通知channelは新着合図。`message-bounds.mjs:boundedUnread/boundedRecent`で返却を制限 |

room削除はstream終了→メモリroom除去→room directory削除→DB該当行削除。archiveはmarkerを置いて一覧から除外し、ログは保持。member登録がarchiveを解除する。request途中切断、プロセス強制終了の原子性は未実測であり、存在しないrollbackを図へ足さない。

## setup・復帰・席操作・解散

```mermaid
flowchart TD
  Cmd["CLI / legacy-entry"] --> Scaf["scaffoldProject: validation・所有記録"]
  Scaf -->|"既setup"| Resume["resumeProject: 観測→復帰対象決定"]
  Scaf -->|"新規"| Setup["setupProject: connect→ensureRuntime"]
  Scaf -->|"初期保存失敗"| Undo["今回作った足場だけ撤去 / 元errorを返す"]
  Resume -->|"生存不明"| Unknown["typed error / 再作成しない"]
  Resume -->|"停止を確認"| Launch["launchSeat"]
  Launch --> Preflight["model事前実測→leave→credential/設定準備"]
  Preflight --> Native["公開agent_launch / startup.ready"]
  Native --> Ledger["room参加・本人性を記録"]
  Ledger --> Brief["briefのpty_send receipt / busyまたはwait完了確認"]
  Brief --> Ready["ready結果をCLIへ返す"]
  Launch -->|"途中失敗"| Rollback["leave撤去 / 二重失敗をAggregateError"]
  Change["changeSeat: idle確認"] -->|"同harness"| Configure["公開agent_configure→台帳/履歴読戻し"]
  Change -->|"別harness"| Launch
  Change -->|"変更失敗"| Restore["元本人が消えた場合だけ旧設定へ一回戻す"]
  Leave["leaveSeat"] --> Stop["公開close→session不在確認"]
  Stop --> Remove["member削除読戻し→設定/credential撤去"]
  Teardown["teardownProject"] --> StopAll["親endpoint→通常席→3bridge停止"]
  StopAll --> Evidence["ログ/親spool控え・Lattice着地確認"]
  Evidence -->|"成功"| Archive["room archive / 明示purge→所有足場撤去"]
  StopAll -->|"停止失敗"| Keep[".teamを残しtyped errorで再実行可能に"]
  Evidence -->|"控え/room処理失敗"| Keep
```

| 実装 | 所有・受渡し・終了 |
| --- | --- |
| `project-scaffold.mjs:scaffoldProject/ensureProjectRoomMcp` | 既存物/既存blockを保護。setup-stateへ所有記録を先に保存。初期保存以降の副作用全部を自動rollbackする設計ではない |
| `project-runtime.mjs:seatsToResume/verifyProjectRuntime` | 公開session/envとmemberの対応を確認。90秒heartbeat/120秒probeの期限。probe保存とdelivered照会を区別 |
| `ensure-project-runtime.mjs:ensureBridge/ensureProjectRuntime` | 3bridgeを順に更新し、15秒readyと版/digestを確認。readyはlaunchの入力受付だけでは成立しない。途中失敗は同じ入口から再実行 |
| `launch-seat.mjs:launchSeat` | credentialはpathを渡す。launch-phase中の通常配達はpending。catchでleave、finallyでphase解除/自分のMCP接続を閉じる |
| `change-seat.mjs:changeSeat` | configure受付、台帳読戻し、履歴保存をそれぞれ照合。変更後に確認できない場合は専用errorで返す |
| `teardown.mjs:teardownProject/archiveLog` | 段階結果をstepsへ蓄積。停止・控え・room処理失敗時は再実行状態を残す。親harnessは止めない。共有global接続は他project利用があれば残す |

leave/parent_leave/teardownは明示停止操作。SIGINT/強制終了は同じ取消完了を保証せず、残存物・再実行の確認が必要。ユーザーに実行順を選ばせる機構へ変更しない。

## 通常席の配送

```mermaid
flowchart TD
  SSE["wakeup: SSE / HTTP catch-up / ping head差分"] --> Serial["dispatchNew: 順序を直列化"]
  Serial --> Dispatch["dispatch: 現在member宛先・未配達をpendingへ"]
  Dispatch --> Flush["flushSeat: read_seq ack照合"]
  Flush -->|"既読"| Ack["deliveredを保存→acked_read receipt"]
  Flush -->|"未読"| Observe["wake: launch-phase/本人性/既知承認を照合"]
  Observe -->|"送信前"| Hold["held=SEND_OUTCOME_UNKNOWNを永続保存"]
  Hold --> Send["公開pty_sendを一回"]
  Send -->|"統合receipt成立"| Save["delivered永続保存→pending削除"]
  Save --> Receipt["room delivery receipt / cursor前進"]
  Send -->|"成否不明 / 保存失敗"| Held["heldを保持・本文自動再送なし"]
  Held --> Notify["failed receipt / 親への通知だけ再試行"]
  Held -->|"後続read_seqで読了"| Ack
  Observe -->|"席不在"| Retry["seat_unavailable・周期再試行"]
  Retry -->|"150周期"| Abandon["打切りを永続記録 / 失敗receipt保持"]
  Abandon --> Receipt
  Retry --> Observe
```

対応: `wakeup-bridge.mjs:dispatchNew/dispatch/flushSeat/wake/saveDeliveryState/postReceipt/notifyParentOfFailure/catchUp/onHeartbeat`、`wakeup-delivery.mjs:isWakeupBridgeTarget/memberDeliveryMode`。`.team/wakeup-bridge-delivery.json`にprimed/last_seq/delivered/notified/heldを保存し、in-memory sendingと区別する。最初の頭出しは過去全件を送らない。再起動したheldを自動再送しない。

心拍、receiptの404は旧server未対応として個別に止める。SSE無音75秒はabortして再接続し、10回連続接続失敗はprocess終了。明示stopは記録を照合してTERM、必要時KILL、停止確認後に記録を外す。信号handlerはrecordを外してexitするが、送信中の確定ができるとは限らずheldがそのためにある。

## 状態・待機解除・継続通知

```mermaid
flowchart TD
  List["room member + 公開session/env"] --> Observe["SeatObserver.cycle / read"]
  Observe -->|"活動差分cursor / 本人性"| Combine["combineSeatLamp: paneと預け仕事を合成"]
  Combine --> Tick["seat-status tick: 変化/30秒心拍だけ送信"]
  Tick --> Store["room member保存→実効状態/画面"]
  Tick -->|"pane busy→idle・宣言なし"| Nudge["継続通知をroomへ"]
  Tasks["任意Lattice active_set + room claim/撤回/宣言"] --> Patrol["patrolTargets / patrolClaims"]
  Patrol -->|"idleで未完・宣言なし"| Nudge
  Patrol -->|"催促3回"| Parent["縮退疑いを親へ一回通知"]
  Registration[(".team/alarms/*.json")] --> Alarm["alarm tick: 型付き条件または既存script"]
  Alarm -->|"条件未成立 / 評価失敗"| Retain["登録を保持・次周期 / 失敗を記録"]
  Alarm -->|"成立"| Post["roomへ待機解除DMを保存"]
  Post -->|"HTTP成功"| Delete["alarm登録を削除"]
  Post -->|"失敗"| Retain
  Nudge --> Wake["通常wakeup配送へ"]
  Post --> Wake
```

対応: `seat-observer.mjs:SeatObserver`、`seat-status-bridge.mjs:tick/guardedTick/nudgeIfDropped/patrolClaims`、`seat-usage.mjs:combineSeatLamp/decideBridgeContinuation/patrolTargets`、`alarm-bridge.mjs:tick/wake/stopRecorded`、`alarm-write.mjs`、`alarm-condition.mjs:latticeTaskAvailable`。

表示合成と番犬のpane生状態は別。周期記憶はメモリ、表示の正本はroom。観測失敗は送信しない。書込を一度も証明できない場合と、一度成功後の連続10回全失敗を区別して終了する。alarmの条件成立・DM保存・席への配達成立は別段階。alarmのstopはTERM送信と記録撤去で、他bridgeの待機/昇格と同一ではない。取消で登録削除/process停止した時の実子processの終了は今回未実測。

## 親配送とglobal接続

```mermaid
flowchart TD
  Connect["connectParent: 自分のMCP/hookだけ配置"] --> Registered["登録済み / 会話反映はrestart_required"]
  MCP["親MCP parent_join"] --> Caller["harnessProcess / parentFromRequest / 公開本人性"]
  Caller --> Join["joinEndpoint: 同名spool継承または新規"]
  Join --> Channel["共通部品openChannel→rebind"]
  Channel --> Start["索引・room member登録→startEndpoint"]
  Start --> Watch["parent-watch: HTTP/SSE追従"]
  Watch --> Event["saveEvent / cursor: atomic spool記録"]
  Event --> Ready["ready→sending: deliverReady"]
  Ready --> Send["Steer sendToChannel"]
  Send -->|"Codex queue受付"| Submitted["submitted + queue ID/時刻"]
  Send -->|"その他"| Output["syncStates: 出力を確認"]
  Output -->|"emitted"| Submitted
  Send -->|"成否不明"| Unknown["unknown保持 / 本文再送なし"]
  Output -->|"unknown"| Unknown
  Submitted --> Receipt["flushReceipts: roomへrevision付き受付/出力証拠"]
  Unknown --> Receipt
  Receipt -->|"HTTP失敗"| Retry["receipt.pending保持 / receiptだけ再試行"]
  Rejoin["同名parent_join"] --> Rebind["旧channel close / 未受取のwithdraw成立だけreadyへ"]
  Rebind --> Channel
  Leave["parent_leave / teardown / 親process終了"] --> Stop["channel close→所有watcher停止→ready失敗記録→索引解除"]
  Stop --> Preserve["親harness・保存本文・unknownを保持"]
```

対応: `room/parent-client.mjs:runParentClient`、`parent-steer.mjs:clientHarness/parentFromRequest`、`parent-runtime.mjs:joinEndpoint/startEndpoint/stopEndpoint/parentRuntimeStatus`、`parent-delivery.mjs:ParentSpool`、`parent-caller.mjs:registerEndpoint/verifyCaller/forgetEndpoint`、`parent-watch.mjs:acceptMessage/maintainReceiver/catchUp`（以上特記以外skill/scripts）。

global接続記録は`~/.peertable/parent-receivers/`（parentHomeで解決）。本文/cursor/receiptはproject spool。endpoint索引からprojectへ進み、他projectの本文を複製しない。接続設定変更は `parent-connect.mjs:connectParent/removeLegacyHooks/replaceOwnedToml/removeCodexConfiguration`。設定backup→所有照合→自身のMCP/hook更新→接続記録。部分失敗が全設定の自動rollbackを保証するものではなく、既存のconflict/errorとbackupを維持する。

## 配布・診断・配備・復旧

```mermaid
flowchart TD
  Package["package.json bin/files/postinstall"] --> Install["installSkill: 自分のskill linkだけ更新"]
  Install --> Inspect["衝突事前確認→link読戻し"]
  CLI["diagnostics"] --> Doctor["diagnoseProject: room / 公開観測 / 本人性"]
  Doctor -->|"repair指定"| Bridge["ensureBridge / parentRuntimeStatus restart"]
  Tag["既定branchに着地したv tag"] --> Publish["publish.yml: version一致→npm ci→npm publish"]
  Publish --> Gate["prepublish: runtime-contract→祖先/clean→client診断"]
  Build["room image: Dockerfile COPY / CA検査"] --> Transfer["QNAP archive/hash照合→docker load"]
  Transfer --> Up["up.sh: op run→deploy-room.py"]
  Up --> Pending["flock / 直前版・履歴prefix保存 / pending永続化"]
  Pending --> Compose["compose up→accept: image/API/履歴/認証/SSE"]
  Compose -->|"受入失敗"| Fail["exit1・pending保持・削除しない"]
  Compose -->|"受入成功"| Accepted["current/previous/accepted保存"]
  Accepted --> Cleanup["cleanup: QNAP・参照中/未知image保護・archive検証"]
  Cleanup -->|"成功"| Done["exit0・削除結果"]
  Cleanup -->|"未mount/不足/失敗"| Deferred["exit3: accepted/deferred・serviceを戻さない"]
  Rollback["既承認のimage rollback / restore-env"] --> Up
  Rollback --> KeepVolume["最新のroom volumeを維持"]
```

対応: `install-skill.mjs:inspectSkill/installSkill`、`doctor.mjs:diagnoseProject`、`scripts/prepublish.mjs`、`scripts/verify-release-commit.mjs:verifyReleaseCommit`、`.github/workflows/publish.yml`、`room/Dockerfile`、`deploy/up.sh`、`deploy/deploy-room.py:deploy/accept/cleanup/verify_archive/removable`、`deploy/restore-env.py`。

`peertable-client diagnostics`のpackage検査とproject diagnosticsは別入口。repairはread-only診断と副作用が異なる。配備に使うopは運営者が選んだ秘密供給でnpm利用者の要件ではない。復旧は既存image/最新volumeを保持し、削除は成功履歴とQNAP実控えの条件が揃ったものだけ。今回Docker/op・実ホストは呼んでいない。

## 管理資材・公開CLI接点の補足

```mermaid
flowchart TD
  Setup["setup / resume / launch"] --> Assets["upgrade-team-assets: 全対象の安全性と差分を先に確認"]
  Assets --> Templates["charter / member / parent / alarm / done等のallowlist"]
  Templates --> Writes["管理assetだけatomic置換 / 旧所有asset撤去"]
  Assets -->|"利用者管理のMCP"| Preserve["同一なら保持 / 不一致はconflict"]
  Setup --> Root["root room MCP / 所有記録"]
  Setup --> Native["Codex marker block / Cursor marker+env参照"]
  Native --> Remove["teardown / leave: 所有blockと追加excludeだけ解除"]
  Root --> Remove
  Attach["pull-attach-input: room member本人性を読む"] --> Lattice["外部Lattice attach入力"]
  Done["生成done.sh: 証跡とcommit・blob"] --> Completion["Lattice公開CLIの完了/着地処理"]
  Completion --> Report["roomへ完了を通知"]
```

対応: `skill/scripts/upgrade-team-assets.mjs:main/loadState/prepareRoomMcp/writeAtomically`、`room-mcp-config.mjs:expectedRoomMcp/isExpectedRoomMcp/isPeertableRoomMcp`、`remove-managed-room-mcp.mjs`、`ensure-codex-room-mcp.mjs`、`ensure-cursor-room-mcp.mjs:ensureCursorRoomMcp/removeCursorRoomMcp`、`resolve-seat-placement.mjs:resolveSeatIdentity`、`external-pane.mjs`、`make-plan-input.mjs`、`pull-attach-input.mjs`。

生成資材はprojectの既存構造やsymlinkを検証してから管理対象だけを書く。全ファイルの置換を一つのtransactionとは見なさない。Codexはmarkerと追加改行、Cursorは所有markerと追加excludeを記録し、解除時に利用者の現在値を保持する。役割からmodelを選ばず、model/effortは明示値を検査する。

`skill/templates/done.sh`のコード本文はまだ部分読取であり、上図の完了/着地は公開CLIへの接点という範囲の記載。canonical storeと証跡worktreeの分離、binding/receipt全条件、途中失敗と再実行を説明しきる詳細は未調査として残す。`templates/gen-plan.mjs`は固定greeterサンプルであり、一般的な製品setupの実行段階と混同しない。

## 初期調査で確認した構造上の所見

1. `room/server.mjs`にDB/ログ、HTTPと入力検証、状態導出、HTML/CSS/ブラウザJSが同居している。機能の場所を特定するために1000行のfileを跨ぐ。
2. 配送対象判定はserverの`isTuiDeliveryTarget`と`wakeup-delivery.mjs:isWakeupBridgeTarget`に関連する規則があるが、親名除外・必須nameの扱い等は同一ではない。一律置換を前提にせずcaller契約を調べる必要がある。
3. claim履歴/撤回と待機宣言の解釈は `seat-usage.mjs:patrolTargets` と `parent-watch.mjs:checkStall`に現れ、両者の判定条件は違う。重複部分とpolicy差を区別する必要がある。
4. `room/client.mjs`にMCP/購読とpackage診断のファイル目録が同居する。package files、Docker COPY、runtime digest、sourceを読むfixtureも、責務移動時の全callerに含む。
5. 現行文書の廃止済みverify:parent-delivery gate案内はpackage/ADR/CI契約と不一致。今回の図同期で現在の窓口に合わせる。

以上は設計工程へ渡す実読所見。改善案・分割案の採否はまだ決めていない。未実測の取消/クラッシュ経路を新たな成功保証へ変えず、挙動修理は混ぜない。
