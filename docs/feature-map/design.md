# 責務・接続の整理設計

2026-11-03 JST、適用済み `gpt-6-astra` / `xhigh` / fast OFFで設計。実コードの根拠はSol Highで保存した[初期図](initial.md)、[調査台帳](coverage.md)、初期図commit `62e6243e4a7ac9c61fbe4a05945b72d15d9fe0a5`。この文書は実装先の設計であり、実装済み・描画済み・動作確認済みを表さない。

対象はPeertable内部全体。変更行数や全fileの書換えを目標にせず、全機能の入口、状態所有、受渡し、異常経路と実装の対応を説明し、実際に混在している責務を分ける。隣接製品は公開接点までを扱う。

## 1. 採用する変更

| 変更 | 現状の問題 | 整理後の所有者・変更範囲 | 成立条件 |
| --- | --- | --- | --- |
| R1 閲覧画面の分離 | `room/server.mjs`にHTTP/保存とHTML/CSS/browser JSが同居し、画面だけの変更にも保存処理を横断する | 新規 `room/web-ui.mjs` が既存UI/INDEXとその静的な構成部品を所有。serverは同じ文字列をHTTPで返す | 全定数の参照元と評価順をSolで確認し、同じ公開URLのHTMLをbyte単位で維持。外部asset化、script形式変更、意匠変更はしない |
| R2 memberの値の計算を分離 | 実効状態・表示中の活動と保存/HTTPが同じfileにある | 新規 `room/member-view.mjs` に `effectiveStatus`、`compactActivity`、`memberActivity`、`isTuiDeliveryTarget` とそれらだけが使う純粋な定数を移す。必要な関数だけexportする | DB、fs、HTTP、timerを持たず、今の引数・既定値・戻り値・入力非変更性を維持。`compactActivity`は内部helper。時刻の既定評価を先送り/前倒ししない |
| R3 package診断の分離 | `room/client.mjs`のMCP/購読とpackage目録・導入診断が同居 | 新規 `room/diagnostics.mjs` が `runDiagnostics(asJson)` と診断専用の依存・目録を所有。clientは今と同じdiagnostics分岐から呼ぶ | 通常MCPのcredential読取/登録より前に診断へ分岐する順序、JSON/人間向け出力、exit code、必須file判定、到達性確認を維持。importだけで診断や終了を起こさない |
| R4 現行文書と図の接続 | 廃止済み親配送gateの説明と現行package/ADR/CIが不一致。全体から現在の親配送/異常経路へ辿れない | README両言語→current-design/文書地図→機能図→file/functionの入口を接続。旧親配送図は置換前履歴と明記。現行release経路の説明を同期 | `verify:parent-delivery`と旧acceptance scriptを復活させず、現行prepublishとCIの説明にする。新しい公開承認gateを作らない |

R1〜R3は責務を移す変更である。DB schema、保存path、log形式、member/receiptのkey、MCP tool schema、CLIのbin/引数、HTTP path/status/body、時限値、再試行回数、送信/停止の方針を変更しない。新moduleは同じpackage内の実装部品であり、別製品の公開APIとして増やさない。

R2の候補は既読の関数関係に基づく。実装前の全参照確認で隠れた副作用・可変閉包が見つかれば、その関数を無理に純粋化しない。具体的な差異を設計差分に残し、契約や責任境界が変わる場合だけ、まとまりとしてAstraで設計を見直す。新しい引数の大量注入や汎用repositoryをその場で作らない。

## 2. 整理後の依存方向

以下は設計図。最終図はSolの実装後に実ファイルと照合して別途保存する。

```mermaid
flowchart TB
  Http["HTTP要求"] --> Server["room/server.mjs\n認証・検証・保存と応答の順序"]
  Server -->|"唯一の書込所有者"| Data[("room.db / log.jsonl / archive marker")]
  Server -->|"member・bridge値・activity log"| Member["room/member-view.mjs\n値から実効状態・活動・宛先種別を計算"]
  Member -->|"値 / 既存の例外"| Server
  UI["room/web-ui.mjs\n既存HTML・CSS・browser JS"] -->|"同一のUI/INDEX文字列"| Server
  Server -->|"HTTP JSON / HTML / SSE"| Browser["閲覧ブラウザ"]
  Browser -->|"messages差分・member再取得"| Http
  Entry["room/client.mjs\n既存CLI分岐"] -->|"diagnostics時のみ"| Diag["room/diagnostics.mjs\npackage検査・結果出力"]
  Entry -->|"通常MCP"| MCP["handler / cursor・ack / subscribe"]
  Entry -->|"parentモード"| Parent["既存parent-client.mjs"]
```

serverは引き続きDB/cache/logと生存中SSE streamの唯一の所有者となる。`loadRoom`/旧member移行、`rowToMember`/`putMember`、`readMessages`、`post`、archive/purge、receipt更新の保存責任を維持する。`bridgeHealth`、`readActivityMessages`、`deliveryPlanFor`はI/Oを伴う読取と組立ての窓口としてserverに残す。R2へは既存の値だけを渡し、serverのDB参照を透過的に持ち出さない。

この段階ではHTTP routerを汎用化せず、routeの前後関係と認証・validationを同じ入口に保つ。最終対応表ではrouteごとに保存窓口・読取窓口・返却を区別する。図のためだけに同名wrapperや並列のstate層を作らない。

## 3. 不採用案と維持する境界

| 案 | 採否と理由 | 最終図で示すこと |
| --- | --- | --- |
| serverを一度にrepository/service/router/event-busへ分割 | 不採用。既存の同期追記→SSE→応答、旧データ移行、purge時のstream終了と削除の順序を、未確認の新しい層へ分散させる必要がない。まず画面と純粋な値の計算という明確な境界だけを分ける | serverの中にもHTTP・保存・購読の各窓口を明示し、一つのDB所有者を保つ。残るI/Oの関係を隠さない |
| serverとwakeupの配送対象判定を同じ関数にする | 不採用。親名除外・必須name・親受信口の扱いにpolicy差がある。serverの判定はR2へそのまま移し、wakeup側は既存所有者を保つ | 保存応答に示す配達計画と実送信候補の各判定根拠。似た名称を同一保証と読ませない |
| claim/撤回/待機宣言の共通parserを新設 | 今回は不採用。`patrolTargets`と`checkStall`は判定条件・時点が違い、単一の事実モデルが共有されるという実読証拠がない。抽象化より両policyの差を明記する | 通常席の催促と親の停滞通知、それぞれの履歴範囲・抑制・再試行。台帳を増やさない |
| 3bridgeのstart/stop/loopを共通framework化 | 不採用。公開観測、時限script、配送heldは状態の寿命も停止証明も異なる。共通化でTERM受付を停止確認に読み替える危険がある | 各bridgeのready、heartbeat、連続失敗、signal、record撤去、残存状態を個別に描く |
| ParentSpoolと通常席配送を統合 | 不採用。公式channel/queue受付と公開pty_sendの証拠が違い、spoolとheldの再送条件も異なる。共通なのは結果不明を成功とせず本文を勝手に再送しない契約 | room保存、送信開始、外部受付/出力、receipt反映、read ackと人間による処理完了を区別 |
| launch/change/leave/teardownを万能workflowへ統合 | 不採用。既存の機能別moduleと公開adapterを利用する。roll back可能な範囲は各入口の所有物と同一性で異なる | 事前検証、所有記録、各副作用と補償、補償失敗、finally、明示停止と強制終了の差 |
| 部分失敗にtransaction・自動再送・新retryを追加 | 不採用。構造整理を越える挙動修理となる。現状の限界を記載し、必要な修理所見は担当正本の別工程へ置く | JSONL/DB、複数設定file、QNAP受入とcleanupを一括transactionに描かない |
| OS/隣接製品内部を図のために移植・調査 | 不採用。担当境界を維持。Peertable adapterからの公開引数/receipt/CLIと返却だけで接続を示す | 接点の前提、相手が所有する処理、Peertableに返る証拠、不明時の処理 |

## 4. 維持する状態・順序・失敗契約

| 機能 | 正本・所有者 | 維持する順序・完了境界 | 停止・取消・途中失敗・unknown・後始末 |
| --- | --- | --- | --- |
| room保存 | serverのJSONLとSQLite。member/bridge/deliveryはDB | 同期追記成立→SSE/保存応答。DB receiptが配達証拠。UI更新は別 | 各I/Oの既存例外をそのまま伝える。新しいrollback/catch-allを足さない。archiveは保存、purgeはstream終了後に削除 |
| member表示 | room DB/bridge報告からserverが導出。R2は値の計算だけ | 欠測/古い報告のunknown、活動表示、親種別を維持 | R2がDB/cache/timerを持たず、観測失敗を新しい成功にしない |
| 閲覧 | serverがHTML/SSE、ブラウザがDOM/閲覧cursor | catchUpとseq重複除去、member再取得、live時だけの演出 | SSE切断のtimer/stream解除、無音とhead差分の再取得を維持。表示確認は保存/処理完了の証明ではない |
| 通常MCP | clientのcursor/ackSeq、serverの会話 | read_unreadだけcursorを進め、次postにack。上限付き本文。通知は新着合図 | 通知再接続を本文配達と混同しない。R3で起動前の必要条件やモード分岐を変えない |
| setup/resume | setup-stateと管理資材、room台帳 | 事前検証/所有記録→接続/資材→runtime ready/復帰確認 | 自分の作成物だけ補償。確認できない本人を再作成しない。全設定のtransactionではない |
| launch/change/leave | project所有物と公開session本人性 | 起動受付→ready→room登録→初回指示receipt/実ターン。退席はclose後の不在確認 | launch失敗補償/二重失敗、changeの一回復元、phase解除、client close。既席を操作しない |
| wakeup | delivery JSONのheld/delivered/notified/cursor | held保存→一回send→成功保存→pending除去/receipt | 成否不明や成功保存失敗はheld。本文再送なし。receipt/通知だけ再試行。ack解消と150周期打切りを区別 |
| seat-status | 公開観測cursorはbridge、表示台帳はroom | pane生状態と仕事込み表示を別に扱う。差分/heartbeatのみ書込 | 初回未証明と既成功後の連続失敗、催促/親通知、stopのTERM/KILLと不在確認を区別 |
| alarm | .team/alarms、評価loop | 条件成立→roomにDM保存→登録削除。席配達は後段 | 不成立/評価失敗/POST失敗では保持。明示停止と実子process完了は同一保証でない |
| 親配送 | project spool/cursor/receipt、globalはendpoint索引 | ready→sending→queue受付または出力証拠→receipt。queue ID/時刻保持 | unknown本文保持/自動再送なし。withdraw成立だけrebindでready。receipt失敗は本文送信と分離 |
| connect/親停止 | 自身の設定block/marker、endpointとwatcher | 登録と実会話反映を分離。本人性を照合して所有watcherだけ停止 | 他設定/他project保持。親harness停止なし。故障時の索引保持と正常終了時の撤去を区別 |
| teardown | steps、ログ/親spool控え、所有台帳 | 停止/控え/着地確認→room archiveまたは明示purge→所有足場撤去 | 失敗時は.teamと再実行状態を残す。unknown本文保持。共有接続と利用者変更は残す |
| 配布/復旧 | package/CI、accepted/pending/image-retention、既archive | 同梱→既定branch gate→公開。配備受入成立→cleanupは別 | pending失敗とaccepted/deferredを区別。既volume/実控え保護。実機/QNAP/停止再起動は今回未実施 |

## 5. 実装前の全参照確認

Sol High適用後、変更前に下表の検索結果と読取範囲を保存する。`rg`で名前を検索しただけでは読取済みとせず、各参照が実call、文字列contract、fixture、配布目録、文書のどれかを確かめる。必要な参照の終了条件は「該当集合を保存し、全行に処置または変更不要理由がある」。既存testのソース位置依存を直す場合、元が守っていた公開挙動・禁止事項を弱めない。

| 窓口 | caller・fixture・export・配布への到達確認 | 実装時の検証 |
| --- | --- | --- |
| R1 UI/INDEX、server entry | server内参照、全repoのHTML/source抽出test・experiments、npm bin/files、room/Dockerfile、診断必須file目録、README/UI関連契約 | baseと候補をそれぞれ隔離DATA/loopback portで起動し同じHTTP pathのHTML bytesを照合。実ブラウザでmember/発言/catchUpを確認。ownerのカード意匠を保つ |
| R2 指定4関数+private helper | server内の全call、閉包で参照する値、source抽出fixture、HTTP member/summary/message/delivery応答のconsumer、package files/Docker COPY | 既存の期限境界・unknown・活動履歴・親/通常席の反例を優先。base/candidateで同じHTTP入力/状態fixtureの結果を照合。時刻だけを正規化する場合は対象を明記 |
| R3 diagnosticsとclient分岐 | prepublish/run-product-ci、bin、package必須file目録、room/clientのimport、runtime-digest、全診断test・source fixture、parent-client分岐 | 診断JSON/人間向け結果/exit、欠落file検出、通常/親MCPの起動分岐。移動先もpackに存在し、通常起動で診断の副作用なし |
| 動くコードの到達範囲 | `package.json`、lock（依存追加なし）、`room/Dockerfile`、runtime-digestの既対象が分割後も取りこぼさないこと、構文check globとCI | 新moduleを明示同梱。Dockerのserver相対import全体を検証。診断分離で既digest範囲を黙って縮小せず、UI変更でbridgeを再起動する新policyも足さない |
| R4 正典と現行入口 | README両言語、docs/00_overview、current-design、deploy/README、現行ADR/CI契約、旧親図の参照、Markdown link validator | 現行gate参照と相対linkの検査。既定branch祖先gateは候補branchで成立しないことを理解し、skipで公開可能扱いにしない |

初期索引の対象はroom/skill/scripts/deploy/workflows等の148fileであり、全repoのテスト資材の網羅証明ではない。変更窓口の参照検索はrepo全体（とくにexperiments、package、docs）で行う。無関係な全試験や実席を新たに動かす理由にはしない。

## 6. 全体図を完成させるための残る読取

以下は設計上の未確認。新たな実コード読取はSolで行い、初期snapshotを書換えず実装期の調査台帳を追加する。処理が既に独立している部分も、図の端に未読を隠したまま完成にしない。

| 群 | 読取項目 | 図に戻すもの |
| --- | --- | --- |
| room/R1〜R3 | serverの未読CSS/閉包、全routeの認証・body検証・DB/JSONL順序、diagnosticsの分岐/依存と全caller | HTTP path別の入口→validation→所有状態→応答、SSE lifetime、UI/API/処理完了の分離 |
| 起動と解散 | launch/change/leave/teardown、seat-credential/approval/launch-phase、SeatObserverの未読部分と関連tests | 全catch/finally、確認失敗/復元/補償失敗、残す所有物、期限と中断 |
| bridge/親 | wakeup未読helper、ParentSpool全分岐、parent-watch-logic、platform/process/Windows file/process adapter未読部分 | held/spool/receipt/cursorの遷移と保存時点、停止の本人性、fallback・失敗・lock解除 |
| wrapper/生成物 | CLI互換wrapper、ensure-all/bridge/room-MCP、refresh-seat-identity、post-message、set-mission、Codex/Grok/Win helperとparent hook入口 | 同じ公開入口へ至る引数変換、副作用と終了code、呼ばれていない旧経路の区別 |
| 完了/着地接点 | templates/done.sh全文、todo-extraction-from-plan、independence-refresh、member/parent/standalone charterの実行案内 | canonical storeと証跡worktree、commit/blob/binding、Lattice返却、room通知、途中失敗と再実行。Lattice内部へ広げない |
| 配備/復旧 | deploy/restore-env未読部分、compose/Caddy/opの入力接点、product-full-ciと実行runnerの差 | 秘密の参照/一時file、受入とcleanupの別終端、backup/復旧前提、実測していない範囲 |
| 関連test/fixture | 上の変更/接点を実際に守るtestsとexperiments。既存全体runnerの実行範囲 | 静的読取・fixture試験・local runtime試験・実機未確認の区別 |

全fileの本文読取を無差別に増やすのでなく、各機能で未説明の入口・状態writer・停止/失敗分岐が残っていないかで読む範囲を決める。runtime外の例示・履歴・他製品は種類と理由を明記する。全精読/全OS実測の主張はしない。

## 7. 最終図の構成と完了判定

初期図は設計前snapshotとして保持。最終入口は `docs/feature-map/README.md` とし、全体から以下の機能別図へリンクする。必要な詳細は別fileへ分け、一枚へ全分岐を詰め込まない。

| 機能別の図 | 必須の対応と失敗経路 |
| --- | --- |
| room・閲覧・MCP | route→保存/状態導出→response/SSE→DOM、cursorとack、archive/purge、切断/再接続 |
| project・席ライフサイクル | setup/resume、launch/change/leave、所有記録/本人性/初回指示、補償とfinally |
| 通常配送 | pending/held/delivered/ack/打切り、直列化と永続化、通知/receiptのみの再試行、再起動 |
| 状態・待機 | SeatObserver/表示とpane生状態、claim巡回・親停滞通知の差、alarm条件/保存/削除、各stop |
| 親配送 | join/rebind/channel、spool状態遷移、receipt/revision/queue ID、connect/leave/親process終了/故障 |
| 生成資材・着地 | 管理対象/利用者所有、root/Codex/Cursor/Grok、done/証跡/公開Lattice接点、修復可能な残存 |
| 解散・配布・復旧 | teardown段階、archive/purge/親本文控え、pack/prepublish/CI、配備pending/accepted/deferred、最新volume保護 |

各図には状態の所有者、caller、渡す値、副作用、成功/失敗の返却先を付ける。停止・取消の入口がない機能は「取消APIなし、プロセス中断時はここまで」と明示し、存在しない状態遷移を追加しない。対応表は実在するfileへの相対linkと関数/routeを記載する。所有されるデータと単なる表示用の値を区別する。

Mermaid sourceからSVGを実際に描画し、全図を画像として目視する。大きい図は分割し、日本語欠け・切れ・交差による読違いを修正する。描画tool/版、sourceと出力のSHA、確認した図を担当artifactへ保存する。製品の図はブラウザ導入を利用者の実行要件にしない。

## 8. 実装と検証の順序

1. Sol Highの適用を確認し、R1〜R3の全参照/閉包と既存testを読む。同時に残る機能の読取をまとまりで進め、図の未説明箇所を埋める。挙動修理所見は別工程へ記録する。
2. **roomのまとまり**としてR1/R2を実装。package/Docker/必須file目録/source fixtureまで同時に届かせ、関連testと隔離HTTP比較を行う。baseの控えは読取専用、旧休止候補を比較対象に混ぜない。
3. **clientのまとまり**としてR3を実装。diagnostics/pack/runtime-digest/分岐の整合を確認する。必要な新testは公開挙動の反例を守るものだけにし、export行数等の実装をなぞるtestを増やさない。
4. **図と正典のまとまり**として最終図・現在の調査台帳・対応表・改善理由を同期しR4を行う。廃止gateの説明は現行ADR/実装の裏付けを示して更新する。
5. 変更に関連するfocused test、製品が持つ全体CI runnerの安全なローカル部分、構文・docs contract、pack内容/隔離package入口を確認する。local processはこの試験が作ったものだけ終了し、終了/一時file整理も記録する。Docker/公開/host/実席試験は実施しない。
6. 図を描画して目視し、差分・試験結果・未確認/既知制限を固定候補へ結びつける。適用済みAstra xhighで責務と全接続/状態/失敗経路を最終確認する。所見は同じ任務で解消し、実装修正が必要ならSolへまとまりで戻す。

通常checkout、旧90d6e1c、初回Claude原因unknown、次配備QNAP等の未実測条件は維持する。完成候補をレヴィアタンへ返すまで専任を持つ。公開・実機配布・稼働席/本番の停止再起動は今回の完了条件に含めない。

## 実装時の接続具体化

R1のUIはserverの既存心拍値を第二引数heartbeatMsで受ける。HTMLの値を変えず、serverへの逆参照をなくす。R2の既存STATUS_STALE_MSはmember-viewからexportし、serverのbridgeHealthと同じreadonly値を共有する。R3のrunDiagnosticsはclientの既存MCP_VERSIONを第二引数で受け、二つの版数源の比較を保つ。いずれも同梱module内部の引数で、CLI/HTTP/MCPの公開引数は追加しない。
