# 最終の図・コード整合確認

2026-11-03 JST、get_selfで適用済み`gpt-6-astra` / `xhigh` / fast=false（accepted）を確認して実施。入力候補は`464a70325920fbc0332d868bea86a1e19b4d422c`。下記の文書所見を修正し、現行15図を再描画・目視した。製品コードは検証済みR1〜R3の`7970921`から変えていない。完成候補のSHAと全成果物hashは担当artifactの`final-candidate-manifest.json`へ結合する。

全体図→7機能詳細→実file/関数、状態所有と受渡し、正常・停止・取消・途中失敗・unknown・後始末を照合した。受付、本文出力、room receipt、読取位置、DOM反映、AI処理完了は別々の事実として辿れる。対象の図と責務整理について、下表の所見は解消した。指導担当の成果確認・不足返却は別であり、main統合・配布・本番の完了ではない。

| 最終確認で直した説明 | 実装根拠と処置 |
| --- | --- |
| 関数索引の誤検出 | smoke-client / AitermClient / SeatObserverに存在しなかったhandler等を削除。実method、template、package/CI/composeへのリンクを補完 |
| setupとresumeの入口 | resumeをscaffold経由とする矢印を修正。接続・資材同期→欠席再起動→runtime/probeを区別 |
| changeとlaunchの途中失敗 | 復元は元本人の生存一致を確認できない場合で、一致不明も含む。別harness成功後の台帳/履歴確認、launch台帳確認失敗の補償も図へ接続。detached waiterの寿命をlaunch完了と分離 |
| roomの更新と応答 | optional token条件を明記。read_unreadはcursor更新後にroster取得が失敗し得る。postはseq増加後の追記失敗でseqを戻さない。処理完了の保証へ拡張しない |
| 通常配送の照合範囲 | wakeは現行member/sessionと公開生存観測であり、Peertableで保存PID/開始identityを再比較する経路ではない |
| 状態と催促のpolicy | nudgeは2分以上busy後のpane idle、巡回はjob込みstatusとpane由来busy開始を使う。nudge失敗時のepisode保持、nag抑制中も対象外なら計数解除、alarm観測不能時の記録撤去を記載 |
| 親の再bindと停止 | 新binding保存→旧channel closeの順、saveEvent/saveCursorの別atomic更新、明示停止と親消失exitを区別。毎秒同期はsendingがある時だけ。receipt_errorの成功時解除はdigest条件外 |
| teardownの失敗順 | 停止失敗でもLattice着地照会を行い、その後.teamを残して返す順へ修正 |
| 配備とdoneの保存範囲 | 配備の履歴prefixはメモリ、pendingはimage情報だけ。done後のcompileはwitness次第、pushはupstream次第と明記 |

既存の部分失敗を新たに修理したり、条件・再送・停止policyを統一したりしていない。特にparentのnull/withdrawn→ready、unknown保持、emitted-by JSON互換読取、done後の失敗、配備accepted/deferredを確認した。隣接製品の内部を所有せず、互換読取の例外は図の説明へ残した。

責務移動はUI文字列、member値計算、package診断に限定した。serverのDB/log/cache/SSEと同期保存順、公開HTTP/MCP/CLI、validation/例外は維持。全caller等の73file処置、package/Docker/digestへの接続、同値確認と関連試験原本を再読した。全体runner後のruntime bytesが不変であることも確認した。

現行15図はMermaid CLI 11.12.0 / Chrome 131.0.6778.204で描画。全画像をAstraで目視し、最後に変更した7図を再目視、残る8図は同じターンで目視したPNGとのbytes一致を確認。日本語、矢印、切れと重なりを点検した。初期8図とSol15図の記録は別snapshotとして保持する。

検証と残る制限は[確認範囲](verification.md)。ローカル製品runner、同値、実ブラウザSSE、pack入口は成功。追加3試験はbaseでも失敗し未解消。3OS実機、Docker、QNAP配備/復元、実席/本番は未確認で、旧90d6e1c未統合・未公開、Claude初回原因unknownも維持する。新しい挙動所見は静的確認であり、既知試験の失敗原因を特定した意味ではない。

原本root: `/srv/bellteam/bots/bot-2cb22a38/artifacts/peertable-feature-map-20261102/`。`astra-settings.json`、`astra-review.json`、`render-final/manifest.json`、`final-docs-tests.log`と固定候補manifestを参照する。
