# Peertable機能図

[全体図](overview.md)から各機能の詳細、[実ファイル・関数](code-map.md)へ辿る。図は保存、受付/出力、画面反映、AI処理完了を区別し、停止・取消・部分失敗・結果不明・後始末を機能ごとに記載する。

| 全体図の機能 | 詳細図・所有と異常経路 |
| --- | --- |
| room / 閲覧 / MCP | [保存・HTTP・表示](room.md) |
| setup / resume / launch / change / leave | [ライフサイクル](lifecycle.md) |
| 通常席配送 | [pending・held・ack・receipt](wakeup.md) |
| 状態 / 待機 | [観測・巡回・alarm](waiting.md) |
| 親配送 | [接続・spool・channel・停止](parent.md) |
| 管理資材 / 完了接点 | [設定所有・互換入口・doneと着地](assets.md) |
| teardown / 配布 / 復旧 | [解散・package・配備・rollback](operations.md) |

各詳細のMermaidと対応表、`figures/`の実描画SVGを併せて読む。[確認範囲](verification.md)で静的読取・実行済み・未確認/制限を区別する。[最終整合確認](final-review.md)にAstraの所見と解消内容を記録した。

- [初期図と実ファイル・関数](initial.md) — 設計前の履歴snapshot。現在の図ではない。
- [責務・接続の整理設計](design.md) — Astra xhighによる採用案、不採用理由、契約維持、全参照確認と残る読取。実装前の設計。
- [責務移動の実装到達点](implementation.md) — R1〜R3の接続とローカル検証、baseからの既知失敗。全体完成前。
- [初期調査台帳](coverage.md) — 初期の実読、部分読取、索引のみを区別し、全精読へ読み替えない。
- [campaign](../plan_feature-map-refactor-20261102.md) — 初期図→設計→実装→最終図の到達点。
- [現行設計契約](../current-design.md) — 公開挙動の契約。廃止済みgateの案内を現行prepublish/ADR/CIへ同期済み。

図は処理の受付、処理成立、表示への反映を区別する。矢印は呼出し/データ/副作用の内容を明示する。隣接製品との公開契約と既存の互換読取接点を描き、その内部は対象外。各節の対応表から実ファイル・関数へ進める。
