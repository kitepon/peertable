# 責務移動の実装到達点

2026-11-03 JST、適用済みSol High。設計R1〜R3を実装し、公開path/CLI/MCP、DB schemaと保存形式は維持した。全体図の詳細完成・描画・最終Astra確認は残っている。

| 移動先 | 呼出し元と引数 | 所有・副作用 |
| --- | --- | --- |
| [web-ui.mjs](../../room/web-ui.mjs) `UI/INDEX` | [server.mjs](../../room/server.mjs)のGETルート。UIはroom名と既存HEARTBEAT_MS、INDEXは現役/解散room名 | HTML文字列を生成する。DOM/購読処理は返すscript内でブラウザが実行。server DBやHTTPを参照しない |
| [member-view.mjs](../../room/member-view.mjs) `effectiveStatus/memberActivity/isTuiDeliveryTarget` | serverのmembers応答・deliveryPlanFor。既存member/bridge/履歴/時刻を渡す | 値の計算のみ。STATUS_STALE_MSをserverのbridgeHealthとも共有。wakeup側の別policyは変更しない |
| [diagnostics.mjs](../../room/diagnostics.mjs) `runDiagnostics` | [client.mjs](../../room/client.mjs)のdiagnostics分岐でdynamic import。asJsonと既存MCP_VERSIONを渡す | 既存package検査と結果出力。通常/parentモードでは呼ばない。import自体では診断しない |

参照検索原本は担当artifactの `refactor-references.txt`。repo全体の実call、bin、prepublish/CI、Docker、digest、UI source fixtureを確認した。元のserver/client entryを起動するconsumerは同じ入口を使い続ける。ソースを読む画面試験5本は新しい所有先に向け、assertion自体は維持した。npm filesに新3module、Docker COPYにserver依存2moduleを追加。runtime digestは分離前に含んでいた診断本文も引き続き含め、server/UIをbridge digestへ新規追加していない。

## この段階の確認

- 製品全体runner `node scripts/run-product-ci.mjs` はexit 0。構文、公開adapter/親配送/receipt/UTF-8/配置/文書/診断を含むローカル範囲。3OS実測ではない。
- 画面の元sourceと移動先、生成HTML（日本語・特殊文字）、生成browser scriptの構文、member関数本文、診断関数本文をbaseと比較。HTTP router全体はUIへの心拍引数以外同じ。比較原本 `move-equivalence.json`。
- focused試験でavatar色/live flow/room routing/summary/UTF-8が成功。移動後に見つけた心拍引数漏れは修正し、effective-statusとroom archiveも再実行成功。
- npm pack（scripts無効、公開なし）に新moduleが存在し、展開packageの診断がready。package版数を意図的に変えた反例はversion_consistency=fail/exit1。一時展開は撤去。`pack-check.json`。
- git diffの空白検査成功。実ブラウザ/実描画、Docker build、実席/実機、QNAP/cleanup/restore、本番は未確認。

## baseでも失敗する追加試験

今回追加で実行したmember-activity-fx、member-role-display、read-ackは、隔離した同じbase `ab74745`でも失敗した。前二者は同じassertion、read-ackは同じMCP post応答待ちで失敗。`baseline-results.json`と各baseline logへ保存し、一時base展開は撤去した。根因調査・挙動修理はこの構造整理に含めていない。

member-activity-fxの常設状態文字assertionは現在のオーナー意匠と整合していないが、この記録だけで試験や意匠を変更しない。member-role-displayの固定field配列assertionもbaseからの未解消所見。read-ackの原因は今回特定していない。これらを成功・全試験合格と報告しない。

担当成果物の絶対root: `/srv/bellteam/bots/bot-2cb22a38/artifacts/peertable-feature-map-20261102/`。初回失敗logと修正後logを区別して保持する。packは実装途中の控えであり、完成候補の配布証明は最後に更新する。
