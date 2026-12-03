# 確認範囲と残る実測

base `ab7474518da50e02e2e18fb5b62a92969b78a456`、専用branch `refactor/feature-map-20261102`。初期図 `62e6243`→Astra設計 `dca5019`→責務移動 `7970921`→図/正典同期`464a703`→[Astra最終整合と文書所見解消](final-review.md)という順で保存。公開・本番反映の許可や完了を表さない。

| 確認 | 根拠と範囲 |
| --- | --- |
| 初期静的調査 | 148fileのpath/関数索引。本文42/主要箇所14/既部分読取再利用11/索引のみ81という初期時点を保持。索引を精読/実測へ読み替えない |
| 実装期の静的調査 | room routeと移動箇所、席ライフサイクル、通常/親配送、3bridge、設定所有、CLI/wrapper、完了/着地、配布/復旧接点を追加読取。implementation-reads.jsonとmap-readback.jsonへfile/hash/範囲を保存 |
| 責務移動の同値確認 | 元と移動先のUI生成HTML（日本語/特殊文字）、生成script構文、member/診断関数、HTTP router。UI心拍値と診断版数の明示引数だけを区別 |
| ローカル製品runner | run-product-ci exit0。構文、runtime、統合配送fixture、親spool/MCP、receipt、UTF8、Windows adapter fixture、配置、docsと診断。3OS/実席の受入ではない |
| focused試験 | avatar色/live flow/routing/summary/UTF8/effective-status/archive成功。初回の心拍引数漏れは修正後再確認 |
| 隔離実ブラウザ | 自分のloopback serverとfixture member/履歴をChromeで読取。初期DOMとSSEからの1件追加、pageerrorなし。browser-smoke.json/png。server/browser/一時DATAを終了・撤去 |
| pack | scripts無効のlocal packにnew3module、122 runtime/script bytes一致、展開した4entry exit0、意図的版不一致fail/exit1。最終候補とも全同梱fileを照合。registry導入ではない |
| 描画 | 初期8図とSol15図を履歴保存。最終15図をfiguresへ再描画しAstraで目視。source/output SHA・tool版・目視結果はrender-final/manifest.json。sourceだけで描画成功としない |
| 最終文書検査 | docs/CI contractを再確認。runtimeは全体runner実行版から不変のため無関係な全試験を繰り返さない |

## baseから残る失敗

member-activity-fx、member-role-display、read-ackの追加試験は同じbaseの隔離展開でも失敗した。前二者は同じassertion、後者は同じMCP post応答待ち。baseline-results.jsonと各logを残し成功に数えない。試験の期待変更や原因調査・挙動修理は本整理へ混ぜていない。[実装到達点](implementation.md)を参照。

## 未確認・対象外・既知の限界

- 全test/experimentsを精読・全実行していない。履歴repro、実認証/実席の受入は対象外。template文書は実行案内と接点を読み、全文の規範監査はしていない。固定greeter例や旧wrapperを現在のsetup本体と混同しない。
- 3OS実機、各harnessの現在会話への受信、自然30分満了、Claude初回timeoutの原因は未確認。旧休止候補90d6e1cは未統合・未公開、原因unknownを維持。
- Docker build/配備、Host/OS/共有runner操作、QNAP実archive/履歴seed、実削除/restore、稼働席/本番停止再起動は行っていない。配布/復旧図は静的実装と既存条件の説明。
- JSONLとSQLite、複数設定file、完了記録と着地/通知は一括transactionではない。強制終了でfinally/一時file撤去が終わる保証はない。任意kill地点全件を実測した意味ではない。
- 3bridgeは同じ本人性/停止証明ではない。room保存、外部受付、receipt、画面反映、AI処理完了も別の事実。特定の表示値で他段階の成功を補わない。
- 隣接製品内部は対象外。既存Lattice契約module importとSteer emitted-by JSON読取の互換接点は[資材](assets.md)/[親配送](parent.md)へ明記。

検証原本の絶対root: `/srv/bellteam/bots/bot-2cb22a38/artifacts/peertable-feature-map-20261102/`。固定SHA/差分/最終検証は`final-candidate-manifest.json`へ結合。未着地候補は既存release gateの祖先条件を満たさず、公開可能扱いにしない。
