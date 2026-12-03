# 通常席の配送

[全体図](overview.md) / [コード対応](code-map.md) / [確認範囲](verification.md)。初期図を基に、実装`7970921`以降の接続へ同期。矢印は呼出し・データ・副作用、DB/ファイルはその機能の所有物。隣接製品の内部は図の外。


```mermaid
flowchart TD
  SSE["wakeup: SSE / HTTP catch-up / ping head差分"] --> Serial["dispatchNew: 順序を直列化"]
  Serial --> Dispatch["dispatch: 現在member宛先・未配達をpendingへ"]
  Dispatch --> Flush["flushSeat: read_seq ack照合"]
  Flush -->|"既読"| Ack["deliveredを保存→acked_read receipt"]
  Flush -->|"未読"| Observe["wake: launch-phase・現行session・生存・既知承認"]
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

[描画SVG](figures/wakeup-1.svg)

対応: `wakeup-bridge.mjs:dispatchNew/dispatch/flushSeat/wake/saveDeliveryState/postReceipt/notifyParentOfFailure/catchUp/onHeartbeat`、`wakeup-delivery.mjs:isWakeupBridgeTarget/memberDeliveryMode`。`.team/wakeup-bridge-delivery.json`にprimed/last_seq/delivered/notified/heldを保存し、in-memory sendingと区別する。最初の頭出しは過去全件を送らない。再起動したheldを自動再送しない。

心拍、receiptの404は旧server未対応として個別に止める。SSE無音75秒はabortして再接続し、10回連続接続失敗はprocess終了。明示stopは記録を照合してTERM、必要時KILL、停止確認後に記録を外す。信号handlerはrecordを外してexitするが、送信中の確定ができるとは限らずheldがそのためにある。

`advanceLastSeq`は連続seqの各対象がdelivered、または送信中でないheldになれば前進する。heldは「成功」ではなく再送しない終端であり、roomのfailed receiptはそのまま残る。対象外になった席は`reconcileSeats/forgetSeat`で候補から外す。delivered集合には150周期の打切りも保存されるので、その内部名を外部の配達成功と解釈しない。

`refreshMembers`失敗は直前の観測を保持し、起動引数や既定socketへ縮退しない。初期の空観測から勝手に席を作らない。`passKnownSeatApproval`は既存の公開approval窓口へ一回許可だけ返し、未知dialogを承認しない。`held`は送信直前に保存、`sending/pending/flushing`はprocessメモリである。

`wake`はmemberから現在のsession IDを取得してAitermへ生存照会する。Peertable側で保存済みPID/開始identityとの一致を再比較する経路ではない。公開入力窓口の保護とPeertable自身の照合を混同しない。

停止判定に使う`bridgeRecordLive`の実装はPIDへのsignal0と90秒以内のprogress timestampであり、OS開始identityの照合ではない。起動lockは10秒、旧record stopはTERM5秒→KILL3秒→不在確認。これを親watcherやalarmの停止保証と同一に描かない。新たな取消APIはない。signal中断時はheld、起動recordと進行timestamp、room receiptを別々に確認する。
