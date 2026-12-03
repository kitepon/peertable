# 全体と状態の所有

[全体図](overview.md) / [コード対応](code-map.md) / [確認範囲](verification.md)。初期図を基に、実装`7970921`以降の接続へ同期。矢印は呼出し・データ・副作用、DB/ファイルはその機能の所有物。隣接製品の内部は図の外。


```mermaid
flowchart TB
  User["利用者 / 公式AIハーネス"] -->|"引数・MCP要求"| Entry["CLI / room MCP / 親MCP"]
  Entry -->|"project指定と所有記録"| Lifecycle["setup / resume / launch / change / leave / teardown"]
  Entry -->|"room API"| Room["room server: HTTP境界"]
  Lifecycle -->|"所有足場"| Team[("project .team / 管理MCP設定")]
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

[描画SVG](figures/overview-1.svg)

| 機能 | 入口・実装 |
| --- | --- |
| CLI | `skill/scripts/cli.mjs` のcommand分岐。旧shell入口は `legacy-entry.mjs` が引数だけを翻訳 |
| room/MCP・親MCP | `room/server.mjs`、`room/client.mjs`、`room/parent-client.mjs:runParentClient` |
| projectと席 | `project-runtime.mjs:setupProject/resumeProject`、`launch-seat.mjs:launchSeat`、`change-seat.mjs:changeSeat`、`leave-seat.mjs:leaveSeat`、`teardown.mjs:teardownProject`（以上skill/scripts） |
| 公開依存境界 | `aiterm-client.mjs:AitermClient`、`room-api.mjs:RoomApi`、`parent-steer.mjs`、`seat-usage.mjs:resolveLatticeInvocation/resolveLatticeExecutable` |

会話の内容はログ、member/receiptはroom DBが正本。`.team/setup-state.json`は生成物・接続の所有記録。通常席のheldと親spoolは、再送判断・未確定本文を保持する運用記録であり、task状態の第二台帳ではない。
