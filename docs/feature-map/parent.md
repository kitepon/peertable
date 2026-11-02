# 親配送とglobal接続

[全体図](overview.md) / [コード対応](code-map.md) / [確認範囲](verification.md)。初期図を基に、実装`7970921`以降の接続へ同期。矢印は呼出し・データ・副作用、DB/ファイルはその機能の所有物。隣接製品の内部は図の外。


```mermaid
flowchart TD
  Connect["connectParent: 自分のMCP/hookだけ配置"] --> Registered["登録済み / 会話反映はrestart_required"]
  MCP["親MCP parent_join"] --> Caller["harnessProcess / parentFromRequest / 公開本人性"]
  Caller --> Join["joinEndpoint: 同名spool継承または新規"]
  Join --> Channel["openChannel→新binding保存→旧channel close・取下げ"]
  Channel --> Start["索引・room member登録→startEndpoint"]
  Start --> Watch["parent-watch: HTTP/SSE追従"]
  Watch --> Event["saveEvent→saveCursor: 別々のatomic更新"]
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
  Rejoin["同名parent_join"] --> Join
  Leave["parent_leave / teardown"] --> Stop["channel close→所有watcher停止→ready失敗記録→索引解除"]
  Stop --> Preserve["親harness・保存本文・unknownを保持"]
  Exit["親process消失をwatcherが観測"] --> End["channel close→ready失敗・receipt/health→exit時索引解除"]
  End --> Preserve
```

[描画SVG](figures/parent-1.svg)

対応: `room/parent-client.mjs:runParentClient`、`parent-steer.mjs:clientHarness/parentFromRequest`、`parent-runtime.mjs:joinEndpoint/startEndpoint/stopEndpoint/parentRuntimeStatus`、`parent-delivery.mjs:ParentSpool`、`parent-caller.mjs:registerEndpoint/verifyCaller/forgetEndpoint`、`parent-watch.mjs:acceptMessage/maintainReceiver/catchUp`（以上特記以外skill/scripts）。

global接続記録は`~/.peertable/parent-receivers/`（parentHomeで解決）。本文/cursor/receiptはproject spool。endpoint索引からprojectへ進み、他projectの本文を複製しない。接続設定変更は `parent-connect.mjs:connectParent/removeLegacyHooks/replaceOwnedToml/removeCodexConfiguration`。設定backup→所有照合→自身のMCP/hook更新→接続記録。部分失敗が全設定の自動rollbackを保証するものではなく、既存のconflict/errorとbackupを維持する。

## spoolの再開と停止

```mermaid
flowchart TD
  Save["saveEventをatomic保存"] --> Ready["ready"]
  Ready -->|"channel IDとsent_at保存"| Sending["sending"]
  Sending -->|"Codex queue受付 / emitted"| Submitted["submitted"]
  Sending -->|"成否不明"| Unknown["unknown: 本文再送なし"]
  Sending -->|"確定した失敗"| Failed["failed"]
  Sending -->|"withdrawn/null観測 または rebind取下げ証明"| Ready
  Submitted -->|"Codex hook取込を確認不能"| Unknown
  Ready -->|"endpoint superseded / stop"| Failed
```

[描画SVG](figures/parent-2.svg)

状態・本文・cursor・receiptは同じJSON fileにあり、各`ParentSpool.transact`がatomic保存する。saveEventとsaveCursorは別更新なので、中断時に片方だけ済むことはある。event identityによる重複除去で再取得を扱う。`withParentLock`は本人性付きBakery ticketを10秒で取得、finallyで自分のticketを撤去する。process強制終了にはfinally保証がなく、次回の死者ticket整理に依存する。記録がsendingのまま中断した場合は、上図の共通channel観測を経て扱いを決める。unknownをそのままreadyにしない。

`syncStates/readEmittedBy`は、出力経路のreasonを共通profileの`steer-channels/.../emitted/*.json`のbyから読む既存互換接点も持つ。共通製品の内部を本任務で変更せず、この読取を純粋な公開API呼出しと表現しない。読めなければ汎用parent_receiver_output理由へ落ちる。

`flushReceipts`は送信時receiptのdigestが現在も同じ時だけpending解除/失敗診断を更新する。成功時のreceipt_error解除はdigest条件の外にある。room側のendpoint/revision照合と組にし、古いHTTP応答でreceipt本文を上書きしない。watcherはSSE/HTTPの本文保存とsource cursor更新を持つ。毎秒の同期はsendingがある時だけで、その他はmaintainReceiverから同期する。親process消失ならchannelを閉じreadyをfailedへ、receipt/health送信後のexit処理で索引を外す。明示stopは本人性一致watcherだけを最大3秒待つ。親harness、過去本文、unknownは停止対象ではない。

`rebind`は新bindingを保存してから旧channelを閉じる。旧close失敗でも新bindingが残り得る。旧channelが非Codexで取下げ成立したsendingだけreadyへ戻し、それ以外はsyncStatesの観測を待つ。停止処理も複数操作であり、watcher停止失敗時に索引解除まで済んだとは返さない。

`parent-platform.mjs`はLinux procのboot/start tick、Darwin ps/lsof、Windows CIMで本人を解決する。判定API失敗と消失を区別する。Windowsの存命はhandle＋開始時刻で照合、close失敗もtyped error。`parent-process.mjs:launchDetached`はWin WMI→bootstrap→watcherの15秒handshakeを持ち、環境値をargvへ置かない。watcherの異常終了や起動未確認をarmed成功にしない。OS差の実機確認は今回の対象外。
