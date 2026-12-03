# 状態・待機解除・継続通知

[全体図](overview.md) / [コード対応](code-map.md) / [確認範囲](verification.md)。初期図を基に、実装`7970921`以降の接続へ同期。矢印は呼出し・データ・副作用、DB/ファイルはその機能の所有物。隣接製品の内部は図の外。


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

[描画SVG](figures/waiting-1.svg)

対応: `seat-observer.mjs:SeatObserver`、`seat-status-bridge.mjs:tick/guardedTick/nudgeIfDropped/patrolClaims`、`seat-usage.mjs:combineSeatLamp/decideBridgeContinuation/patrolTargets`、`alarm-bridge.mjs:tick/wake/stopRecorded`、`alarm-write.mjs`、`alarm-condition.mjs:latticeTaskAvailable`。

表示合成とbusy→idle番犬のpane生状態は別。周期記憶はメモリ、表示の正本はroom。観測失敗は送信しない。書込を一度も証明できない場合と、一度成功後の連続10回全失敗を区別して終了する。alarmの条件成立・DM保存・席への配達成立は別段階。alarmのstopはTERM送信と記録撤去で、他bridgeの待機/昇格と同一ではない。取消で登録削除/process停止した時の実子processの終了は今回未実測。

## 待機宣言を読む二つの窓口

```mermaid
flowchart TD
  Log["room claim/claim撤回の履歴"] --> Patrol["seat-usage.patrolTargets"]
  Log --> Parent["parent-watch.checkStall"]
  Active["Lattice activeTasks"] --> Patrol
  Patrol -->|"合成状態idle＋最新busy開始以後の宣言なし"| Nag["seat-status: nag間隔を満たす席へ通知"]
  Nag -->|"3回の催促"| Esc["親へ縮退疑いを通知"]
  Counts["Lattice ready/active件数"] --> Parent
  Parent -->|"保有席全員の最新自発言が停止宣言なら"| Skip["停滞通知を抑制"]
  Parent -->|"仕事あり・busy席なしがholdMs継続"| Stall["tableStallUpdate: 一回event生成"]
  Stall --> Spool["親spoolに保存→親配送"]
```

[描画SVG](figures/waiting-2.svg)

両者ともclaimを積み、撤回時に本人の最新claimだけを外す。巡回側のstatusOfは`last.status`（job込み合成状態）、lastBusyStartAtはpane生状態の遷移から得る。activeTasks・lastNagも使い、宣言の時刻をbusy開始−10秒と比較する。履歴がない時は宣言の存在で正当待機とする。親側はLattice件数とroomのstatus欄、claim所有者の最新自発言を使う。`tableStallUpdate`のsince/alertedはsource stateに保存し、仕事解消またはbusy席で解除する。二つの判断を一つの共通policyへ置き換えていない。

`alarm-set.sh`は実在project/.teamを確認し、NUL区切りstdinを`alarm-write.mjs`へ渡す。登録は600のJSONで、条件のbash文字列またはlattice_task_readyとplanを保持。alarmは無効なseat/条件を撤去し、parse途中は次周へ。外部条件は30秒timeout、成立後POST成功時だけ登録を削除する。専用取消toolはなく、登録の撤去とbridge停止は別の操作である。POST成功後・登録削除前の中断は再通知の可能性を残し、exactly-onceを保証しない。

`seat-status`はメモリの観測cursor/前回値を持つ。nudgeは2分以上のbusyの後にpaneがidleへ遷移した場合で、idle2分待ちではない。job活動は合成状態へ入り、巡回のstatusOfもその値を読む。nudge条件はpane生状態を読む。nudgeは履歴取得/POSTより先にepisodeを記録するため、通知失敗時に同episodeを再試行しない。巡回は5分のnag抑制を持ち、判定対象外の周期には催促計数を解除する（抑制期間も含む）。3回という分岐だけで、必ず親への通報に到達すると保証しない。

観測失敗はtypedな記録を残し、その席の書込を成功扱いにしない。seat-status停止はPIDのTERM待機/KILLを持つが、alarmの開始identity照合とは別である。alarmはPID観測不能/相違なら記録を消してsignalを送らず、一致時もTERM後に終了を待たず記録を外す。記録なしを実process終了の証明にしない。
