# room保存・状態・閲覧

[全体図](overview.md) / [コード対応](code-map.md) / [確認範囲](verification.md)。初期図を基に、実装`7970921`以降の接続へ同期。矢印は呼出し・データ・副作用、DB/ファイルはその機能の所有物。隣接製品の内部は図の外。


```mermaid
flowchart TD
  Req["HTTP request"] --> Load["loadRoom: room/cache・旧member移行"]
  Load --> Kind{"読取 / 書込"}
  Kind -->|"GET"| Read["messages / members / deliveries / summary"]
  Read --> Derive["bridgeHealth / effectiveStatus / memberActivity / deliveryPlanFor"]
  Derive --> Reply["JSON応答: 保存と配達を別表示"]
  Kind -->|"書込"| Auth{"token設定時に照合"}
  Auth -->|"不一致"| Denied["403 / bridge認証失敗の観測"]
  Auth -->|"一致 / 未設定"| Validate["本文・宛先・receipt世代の検証"]
  Validate -->|"入力拒否"| Invalid["400 / 409 を呼出し元へ"]
  Validate -->|"発言"| Append["post: log.jsonlへ同期追記"]
  Append -->|"保存成立後"| Push["SSE発言 / room_saved応答"]
  Validate -->|"台帳更新"| SQLite["member/bridge/receiptをSQLiteへ保存"]
  SQLite -->|"表示対象の変更"| MemberEvent["SSE memberイベント"]
  Push --> Catch["ブラウザ apply / catchUp"]
  MemberEvent --> Refresh["refreshMembers: 150ms抑制と定期取得"]
  Catch --> DOM["render: DOMを更新 / seqで重複抑制"]
  Refresh --> DOM
  SSE["GET events: stream + 25秒ping"] -->|"切断"| Close["timer解除・stream集合から除去"]
  SSE -->|"無音 / head差分"| Reconnect["ブラウザ再接続・messages差分取得"]
  Reconnect --> Catch
```

[描画SVG](figures/room-1.svg)

| 責任 | ファイル・関数と失敗/停止 |
| --- | --- |
| 保存と台帳 | `room/server.mjs:loadRoom/readMessages/post/putMember/normalizeMemberMeta`。JSONLとDBは別操作。全体を一つのtransactionと見なさない。JSON parse/I/O例外に統一されたHTTPエラー変換はなく、現状をそのまま維持する |
| 状態/配達表示 | `server.mjs:bridgeHealth/deliveryPlanFor` と `member-view.mjs:effectiveStatus/memberActivity`。欠測/古い報告をunknownへ。親receiptはendpoint/revision照合、queue受付IDを保持。保存だけでdeliveredを生成しない |
| 購読/画面 | `room/web-ui.mjs:UI/INDEX` 内の `connect/catchUp/apply/render/refreshMembers`。描画はHTTP保存の同期完了条件ではない。SSE再接続は画面のseq差分取得を伴う |
| 通常席MCP | `room/client.mjs` のhandler、`subscribe/observeSelf`。`read_unread`だけcursor/ackSeqを更新し、次のpostがackを相乗り。通知channelは新着合図。`message-bounds.mjs:boundedUnread/boundedRecent`で返却を制限 |

room削除はstream終了→メモリroom除去→room directory削除→DB該当行削除。archiveはmarkerを置いて一覧から除外し、ログは保持。member登録がarchiveを解除する。request途中切断、プロセス強制終了の原子性は未実測であり、存在しないrollbackを図へ足さない。

## HTTP窓口と正本

全routeは `server.mjs` の `http.createServer` が所有する。読取にはCORSを付け、書込には付けない。書込tokenはbody読取後に検査する。JSON parse/I/O例外を一律JSONエラーへ変換する仕組みはない。

| method / api path（room以下） | 入力・保存・返却 |
| --- | --- |
| GET `/api/rooms` | DATA内directoryとarchive marker→現役/解散の別配列 |
| GET `messages?since` | `readMessages`→JSONLからseq差分。通常parse失敗は伝播 |
| GET `members` | DB全member＋`bridgeHealth/readActivityMessages`→member-view値計算→capabilities付き。活動用parseは壊れた行を飛ばしreadable=false |
| GET `members/:name` | DBのraw member。無ければ404 |
| GET `summary` | cacheのseq/last_tsとDB member数。表示/配達成立ではない |
| GET `deliveries?seq` | 正整数検証、本文存在404、DB receipt優先→無ければmember/bridgeから配達計画 |
| GET `events` | stream集合にresを追加→25秒ping。req closeでtimer解除と集合削除 |
| POST `messages` | read_seqが妥当なら先にMAX更新→本文/宛先検証→post追記→SSE→room_saved＋配達計画。後段入力拒否でも先のack更新は取り消さない |
| POST `members` | normalize→既存欄merge、observe:nullを既存記述子へ上書きしない→putMember→unarchive。新規だけsystem発言、表示field変更だけmember SSE |
| DELETE `members/:name` | DB登録だけ削除。session停止はCLI側の別工程 |
| POST/DELETE `archive` | marker作成/削除。会話・個別URLは保持 |
| POST `bridges` | 通常bridgeの心拍をDBへ。親はrecipient/endpoint一致を要求し409、認証失敗観測を正常心拍で消す |
| DELETE `bridges` | bridge/parent_receiver行と認証失敗観測を撤去。process停止は別 |
| POST `deliveries` | seq/recipient/result/queue ID/時刻/親endpoint/revision検証→409競合またはstale無変更200→DB upsert。queue受付ID/時刻はCOALESCEで保持 |
| DELETE room自体 | stream終了→cache/directory→members/bridges/parent_receivers/deliveries削除 |

## MCP取得とブラウザ表示の別々の進行

```mermaid
sequenceDiagram
  participant Agent as 通常席
  participant Client as room/client
  participant Server as room/server
  participant Web as web-uiのブラウザ
  Agent->>Client: read_unread
  Client->>Server: messages since cursor
  Server-->>Client: 保存本文
  Client->>Client: boundedUnreadで返却範囲・cursor/ackSeq更新
  Client->>Server: rosterTextでmember取得
  Note over Client,Server: 後段失敗時もcursor/ackSeq保持
  Client-->>Agent: 本文とmember情報
  Agent->>Client: 次のpost
  Client->>Server: 本文＋取得済ackSeq
  Server->>Server: ack単調保存・本文追記
  Server-->>Web: SSE data/member（別購読）
  Server-->>Client: room_saved＋配達計画
  Web->>Server: catchUp/refreshMembers
  Server-->>Web: seq差分/状態
  Web->>Web: apply重複抑制→render DOM
```

[描画SVG](figures/room-2.svg)

`message-bounds.mjs`の上限で返していない未読までcursorを進めない。clientの通知channelは本文の代わりではない。ブラウザは`connect`再接続、心拍のhead差分と無音を検知し`catchUp`する。明示の取消APIはなく、stdio/HTTP切断やprocess中断を完了した取消へ読み替えない。clientが取得した本文をAIが処理し終えた事実は、別の発言・工程記録で確認する。

ただし`read_unread`のcursor/ackSeq更新は`rosterText`とMCP応答より前である。後段取得や応答失敗で更新を戻す処理はないため、「AIへの返却を確認した位置」とは同一でない。serverの`post`もメモリseqを増やしてからJSONLへ追記し、追記失敗時にseqを戻さない。保存・応答・表示を一括成功として扱わない。これは現行の静的確認であり、既存read-ack再現試験の失敗原因を特定したものではない。
