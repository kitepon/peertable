# setup・復帰・席操作・解散

[全体図](overview.md) / [コード対応](code-map.md) / [確認範囲](verification.md)。初期図を基に、実装`7970921`以降の接続へ同期。矢印は呼出し・データ・副作用、DB/ファイルはその機能の所有物。隣接製品の内部は図の外。


```mermaid
flowchart TD
  Cmd["CLI / legacy-entry"] -->|"setup"| Scaffold["scaffoldProject: validation・所有記録"]
  Cmd -->|"resume"| Resume["resumeProject: 公開観測→復帰対象判定"]
  Scaffold -->|"新規"| Setup["setupProject: connect→ensureRuntime"]
  Scaffold -->|"既setup"| Resume
  Scaffold -->|"初期保存失敗"| Undo["今回作った足場だけ撤去・元errorを返す"]
  Resume -->|"生存不明"| Unknown["typed error・再作成しない"]
  Resume -->|"再起動対象を確定"| Assets["connect・管理資材/MCP同期"]
  Assets --> Launch["欠けた席だけlaunchSeat: 下図へ"]
  Launch --> Runtime["ensureRuntime→heartbeat/probe確認→CLI結果"]
```

[描画SVG](figures/lifecycle-1.svg)

[teardownの段階図](operations.md)は別に示す。

## 席の起動

```mermaid
flowchart TD
  Call["launchSeat"] --> Pre["model実測→旧席leave→credential/設定"]
  Pre --> Phase["launching marker→公開agent_launch ready"]
  Phase --> Ledger["room登録→本人性を台帳保存→runtime確認"]
  Ledger --> Brief["briefがあればpty_send receipt→busyまたはwait完了"]
  Brief --> Result["台帳の完全性確認→readyを返す"]
  Phase -->|"途中失敗"| Rollback["leaveで撤去・撤去も失敗ならAggregateError"]
  Ledger -->|"途中失敗"| Rollback
  Brief -->|"途中失敗"| Rollback
  Result -->|"台帳確認失敗"| Rollback
  Result --> Final["finally: phase解除・自分のMCP close"]
  Rollback --> Final
```

[描画SVG](figures/lifecycle-2.svg)

## 設定変更と退席

```mermaid
flowchart TD
  Change["changeSeat: idle確認"] -->|"同harness"| Configure["公開configure→台帳更新"]
  Change -->|"別harness"| Launch["launchSeat"]
  Configure --> Verify["台帳・履歴の読戻し"]
  Launch -->|"成功"| Verify
  Launch -->|"変更失敗"| Restore["元本人の生存一致を確認できなければ一回復元"]
  Leave["leaveSeat"] --> Stop["公開close→session不在確認"]
  Stop --> Remove["member削除読戻し→設定/credential/phase撤去"]
  Verify --> Return["結果 / typed errorをCLIへ"]
  Restore --> Return
  Remove --> Return
```

[描画SVG](figures/lifecycle-3.svg)

| 実装 | 所有・受渡し・終了 |
| --- | --- |
| `project-scaffold.mjs:scaffoldProject/ensureProjectRoomMcp` | 既存物/既存blockを保護。setup-stateへ所有記録を先に保存。初期保存以降の副作用全部を自動rollbackする設計ではない |
| `project-runtime.mjs:seatsToResume/verifyProjectRuntime` | 公開session/envとmemberの対応を確認。90秒heartbeat/120秒probeの期限。probe保存とdelivered照会を区別 |
| `ensure-project-runtime.mjs:ensureBridge/ensureProjectRuntime` | 3bridgeを順に更新し、15秒readyと版/digestを確認。readyはlaunchの入力受付だけでは成立しない。途中失敗は同じ入口から再実行 |
| `launch-seat.mjs:launchSeat` | credentialはpathを渡す。launch-phase中の通常配達はpending。catchでleave、finallyでphase解除/自分のMCP接続を閉じる |
| `change-seat.mjs:changeSeat` | configure受付、台帳読戻し、履歴保存をそれぞれ照合。変更後に確認できない場合は専用errorで返す |
| `teardown.mjs:teardownProject/archiveLog` | 段階結果をstepsへ蓄積。停止・控え・room処理失敗時は再実行状態を残す。親harnessは止めない。共有global接続は他project利用があれば残す |

leave/parent_leave/teardownは明示停止操作。SIGINT/強制終了は同じ取消完了を保証せず、残存物・再実行の確認が必要。ユーザーに実行順を選ばせる機構へ変更しない。

`launchSeat`は120秒のmodel事前実測（Cursorは公開起動/close）、room登録90秒、初回指示のbusyまたはwait_process完了60秒を別に確認する。Grokの事前実測homeはfinally撤去。席のhome/credentialはprepare以降の自分の所有物。catchが始まる以前の処理と、launch済みの撤去補償を同じ原子操作としない。送信receiptだけで実ターン開始を返さない。初回指示が無い時のturn_started=falseも正常なready結果である。

`changeSeat`は同じ設定なら副作用なしでunchanged。同harnessではidle確認後の公開configureと台帳/履歴読戻し、別harnessではlaunchと条件付き一回復元を持つ。元processのPID/開始identity・exists・harness_aliveがすべて一致していれば復元launchを重ねない。それ以外は一致不明も含めて一回復元へ進むので、「元席の消失確認だけが復元条件」とは描かない。変更後の台帳不一致と履歴確認失敗は別errorで、確定済み変更をなかったことにしない。

launchのcatchはagent_launch試行印があればleave、試行前ならcredential撤去へ分岐する。phase解除と自分のMCP closeはfinally内の順次処理。初回指示のwait_processはdetachedで起動し、busy観測でlaunchが返ってもwaiterを終了する処理はない。残存observerの寿命までlaunch完了の保証に含めない。これらは現行挙動の説明で、修理は行っていない。

resume/setupは資材とroom MCPを同期してからruntimeを確認する。`ensureBridge`はrecordのlive/版/digestが一致すれば再利用し、必要時だけ旧bridge停止→公開session close→新起動→15秒readyを持つ。親receiverはparentRuntimeStatusで故障/restart_requiredを区別する。`verifyProjectRuntime`のprobe保存・配達確認は別段階。今回これらを稼働席へ実行していない。

CLI `projectOptions`の--repairはproject diagnosticsに副作用を許す明示値。read-only診断と混同しない。診断のrepairからのruntime更新も、公開承認やホスト操作権限を増やす入口ではない。
