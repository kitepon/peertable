# 機能図起点のPeertable全体整理

base `ab7474518da50e02e2e18fb5b62a92969b78a456`、固定branch `refactor/feature-map-20261102`。製品内部全体を、機能図から責任・状態とデータの受渡し・実装へ辿れる構成にする。

図の入口は [機能図](feature-map/README.md)。初期の実装読取は [初期図](feature-map/initial.md)、精読と索引だけの範囲は [調査台帳](feature-map/coverage.md) で区別する。

実行・専任・モデル切替・承認・単一継続予定の担当正本は `/srv/bellteam/bots/bot-2cb22a38/docs/peertable-feature-map-refactor-20261102.md`。旧休止候補90d6e1cを混ぜない。既存の公開契約、保存順、validation、失敗処理を維持する。既存障害の挙動修理や新機能をこの候補へ含めず、公開・実機配布・稼働席/本番停止再起動は実行しない。

| 到達点 | 状態・根拠 |
| --- | --- |
| 初期図 | Sol Highの実読を初期8図と未調査台帳へ保存。commit `62e6243`。描画・最終整合はまだ |
| 設計 | 適用済みAstra xhighで[整理設計](feature-map/design.md)を作成。UI/member値計算/package診断を分離し、保存・配達・停止の既存policyを保つ。全参照確認計画と未読を固定。実装前 |
| 実装 | R1〜R3をSol Highで7970921に実装。UI/member値計算/package診断を分離。R4として現在の図と正典入口/gate案内を同期 |
| 最終図・検証 | 現行15図を描画しSol目視後、適用済Astra xhighで全体整合。文書所見を修正し再描画/目視、docs検査とpack結合。詳細は[最終確認](feature-map/final-review.md) |
| 固定候補返却 | 完成候補を指導担当へ返し、成果確認と不足処理を持つ。main/公開/本番の受入とは別 |

旧 `docs/plan_parent-native-delivery.md` は置換前の履歴。旧verify:parent-delivery gateを復活させず、現行ADR・package・prepublishへ図と文書を合わせる。旧親図は現行の受入手順に使わない。
