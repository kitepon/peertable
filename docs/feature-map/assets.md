# 管理資材・公開CLI接点の補足

[全体図](overview.md) / [コード対応](code-map.md) / [確認範囲](verification.md)。初期図を基に、実装`7970921`以降の接続へ同期。矢印は呼出し・データ・副作用、DB/ファイルはその機能の所有物。隣接製品の内部は図の外。


```mermaid
flowchart TD
  Setup["setup / resume / launch"] --> Assets["upgrade-team-assets: 全対象の安全性と差分を先に確認"]
  Assets --> Templates["charter / member / parent / alarm / done等のallowlist"]
  Templates --> Writes["管理assetだけatomic置換 / 旧所有asset撤去"]
  Assets -->|"利用者管理のMCP"| Preserve["同一なら保持 / 不一致はconflict"]
  Setup --> Root["root room MCP / 所有記録"]
  Setup --> Native["Codex marker block / Cursor marker+env参照"]
  Native --> Remove["teardown / leave: 所有blockと追加excludeだけ解除"]
  Root --> Remove
  Attach["pull-attach-input: room member本人性を読む"] --> Lattice["外部Lattice attach入力"]
  Done["生成done.sh: 証跡とcommit・blob"] --> Completion["Lattice公開CLIの完了/着地処理"]
  Completion --> Report["roomへ完了を通知"]
```

[描画SVG](figures/assets-1.svg)

対応: `skill/scripts/upgrade-team-assets.mjs:main/loadState/prepareRoomMcp/writeAtomically`、`room-mcp-config.mjs:expectedRoomMcp/isExpectedRoomMcp/isPeertableRoomMcp`、`remove-managed-room-mcp.mjs`、`ensure-codex-room-mcp.mjs`、`ensure-cursor-room-mcp.mjs:ensureCursorRoomMcp/removeCursorRoomMcp`、`resolve-seat-placement.mjs:resolveSeatIdentity`、`external-pane.mjs`、`make-plan-input.mjs`、`pull-attach-input.mjs`。

生成資材はprojectの既存構造やsymlinkを検証してから管理対象だけを書く。全ファイルの置換を一つのtransactionとは見なさない。Codexはmarkerと追加改行、Cursorは所有markerと追加excludeを記録し、解除時に利用者の現在値を保持する。役割からmodelを選ばず、model/effortは明示値を検査する。

## 証跡・着地・完了通知

```mermaid
flowchart TD
  Call["監査担当がdone.shを呼ぶ"] --> Evidence["plan/task/証跡の実在・同一git common-dirを検証"]
  Evidence --> Task["canonicalのLattice todo show: in-progressまたはdone"]
  Task --> Land["feat SHA取得→fetch→canonical main確認→必要なmerge/push→祖先確認"]
  Land --> Receipt["run list/observeのschema・対象receiptを照会"]
  Receipt --> Done["未doneだけ証跡blob/digest＋同じtest-resultでtodo done"]
  Done --> Read["todo showを読戻しdone確認"]
  Read --> Compile["witnessがあればindependence compile→対象commit→upstream push"]
  Compile --> Warn["未accept/未着地/pane不足を別軸で表示"]
  Warn --> Post["post-messageでroomへクローズ1通"]
  Done -->|"失敗"| Temp["EXIT trap: descriptor/test-result一時file撤去"]
  Read -->|"後段失敗"| Partial["done記録済み・非ゼロ、再実行はdoneを重ねない"]
  Compile -->|"失敗"| Partial
  Post -->|"失敗"| Notice["CLOSE_NOTICE_FAILED: done済み＋必要な通知本文を出す"]
```

[描画SVG](figures/assets-2.svg)

`skill/templates/done.sh`は生成後もLatticeの内部状態機械を所有しない。証跡はworktreeのfile、blobは共有git object DB、done更新はcanonical storeへ送る。単独モードの完了はroom宣言であり、このscriptを通さない。`--landing-run`はrun landingとrun observeをschema検証して未着地/未acceptを表示する読取専用分岐。通常done分岐にはgit merge/pushとstore更新があるため、今回の調査・検証では実行していない。

script全体は複数の副作用を持ち一括rollbackしない。git失敗はdoneより前に停止、done後のcompile/push/room通知失敗はdoneを戻さない。停止/取消APIはなく中断時は現在のgit/store/一時fileの状態を確認する。trapは通常EXITには働くが強制killを後始末完了にしない。

## その他の補助入口

| 入口 | 責任・データ・失敗の戻り先 |
| --- | --- |
| `legacy-entry.mjs`とsetup/resume/launch/leave/change/doctor/teardown shell | 旧位置引数を現行CLIへ翻訳しexec/import。別の製品処理順序を持たず、CLIのJSON/exitへ返す |
| `change-effort.sh` | effort専用引数をchangeへ翻訳。親が確定したtargetだけを渡す |
| `parent-join.sh/parent-prepare.mjs` | 接続とactor情報を準備しbinding_pending/parent_join要求を返す。HTTPだけで親参加済みにしない |
| parent hook/receiveの4entry | PEERTABLE_PROFILEを共通パッケージの公式hook/receiveへ渡す。親の会話操作の内部は共通部品所有 |
| `ensure-all-bridges.mjs` | 指定rootの既存setupだけ巡回。runtime更新後、欠けた席は600秒lockでresume。失敗をseat-revive.logへ残しexit1。npm installからは呼ばない |
| `set-mission.sh` | member存在→credentialでmission更新→読戻し→全員宛履歴POST→seq/本文読戻し。更新後の確認/通知失敗はCHANGED_BUT系。起動envや席のprocessは変えない |
| `post-message.mjs` | build-only以外は実POSTしHTTP成功と整数seqを確認。成功はroom保存であり、AIの処理完了ではない |
| `refresh-seat-identity.mjs` | 公開観測のPID/startが台帳と一致する時だけargv_digestと観測時刻を更新。不明/相違はexit2、MCPはfinally close |
| `seat-credential.mjs` | 700directory/600file、source token→所有pathへのatomic保存、HTTP利用、所有pathだけremove。値はargvへ渡さずpathだけ返す |
| `todo-extraction-from-plan.mjs` | tracked/clean計画見出し→新規migrate入力JSONとdigestを生成。既存plan reviseやmigrate自体は行わない。Latticeのsrc/todo-contractsをimportする現行互換接点があり、Winはnpm shimかsourceからpath解決する |
| `make-plan-input.mjs` | 公開schema向け初期plan入力とdigest。`templates/gen-plan.mjs`はgreeter固定例で一般setup本体ではない |
| Windows小helper | file URL化、末尾CR除去、CIM identity、parent member JSON、setup JSON保存、pwsh7 shim解決。公開入口へ渡す形式の変換でありホスト設定を変更しない |

生成charter/member/parentは同じroomのclaim/引受/待機、model明示、kickoff-gate、Lattice併用時のdone/accept手順を案内する文書。templateの指示は自動実行ではない。`kickoff-gate`はfreshでdeadでない席、delivered receipt、seq以後の引受発言を全席で照合し、active=0/pending=3/判定不能=1を返す。依頼の保存、配達、引受、工程完了をそれぞれ分ける。
