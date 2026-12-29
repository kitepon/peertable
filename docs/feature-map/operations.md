# 配布・診断・配備・復旧

[全体図](overview.md) / [コード対応](code-map.md) / [確認範囲](verification.md)。初期図を基に、実装`7970921`以降の接続へ同期。矢印は呼出し・データ・副作用、DB/ファイルはその機能の所有物。隣接製品の内部は図の外。


```mermaid
flowchart TD
  Package["package.json bin/files/postinstall"] --> Install["installSkill: 自分のskill linkだけ更新"]
  Install --> Inspect["衝突事前確認→link読戻し"]
  CLI["peertable diagnostics: project指定"] --> Doctor["diagnoseProject: room / 公開観測 / 本人性"]
  Doctor -->|"repair指定"| Bridge["ensureBridge / parentRuntimeStatus restart"]
  Tag["既定branchに着地したv tag"] --> Publish["publish.yml: version一致→npm ci→npm publish"]
  Publish --> Gate["prepublish: runtime-contract→祖先/clean→client診断"]
  Build["room image: Dockerfile COPY / CA検査"] --> Transfer["QNAP archive/hash照合→docker load"]
  Transfer --> Up["up.sh: op run→deploy-room.py"]
  Up --> Pending["flock / 履歴prefix取得 / pending永続化"]
  Pending --> Compose["compose up→accept: image/API/履歴/認証/SSE"]
  Compose -->|"受入失敗"| Fail["exit1・pending保持・削除しない"]
  Compose -->|"受入成功"| Accepted["current/previous/accepted保存"]
  Accepted --> Cleanup["cleanup: QNAP・参照中/未知image保護・archive検証"]
  Cleanup -->|"成功"| Done["exit0・削除結果"]
  Cleanup -->|"未mount/不足/失敗"| Deferred["exit3: accepted/deferred・serviceを戻さない"]
  Rollback["既承認のimage rollback / restore-env"] --> Up
  Rollback --> KeepVolume["最新のroom volumeを維持"]
```

[描画SVG](figures/operations-1.svg)

対応: `install-skill.mjs:inspectSkill/installSkill`、`doctor.mjs:diagnoseProject`、`scripts/prepublish.mjs`、`scripts/verify-release-commit.mjs:verifyReleaseCommit`、`.github/workflows/publish.yml`、`room/Dockerfile`、`deploy/up.sh`、`deploy/deploy-room.py:deploy/accept/cleanup/verify_archive/removable`、`deploy/restore-env.py`。

`peertable-client diagnostics`のpackage検査とproject diagnosticsは別入口。repairはread-only診断と副作用が異なる。配備に使うopは運営者が選んだ秘密供給でnpm利用者の要件ではない。復旧は既存image/最新volumeを保持し、削除は成功履歴とQNAP実控えの条件が揃ったものだけ。今回Docker/op・実ホストは呼んでいない。

## teardownの段階結果

```mermaid
flowchart TD
  Call["teardown: member/session読取"] --> Copy["既定archive: 先にroomログ控え"]
  Call -->|"purge指定"| Stop
  Copy --> Stop["親receiver→通常席→3bridgeを停止"]
  Stop --> Landing["Lattice着地report確認"]
  Landing --> Stopped{"全停止工程が成功したか"}
  Stopped -->|"いいえ"| Keep["steps/errorを返し.team保持"]
  Stopped -->|"はい"| Spool["親spool同期/控え・共有でないglobal接続解除"]
  Spool -->|"保存/着地確認に失敗"| Keep
  Spool --> Room["既定: 解散発言・member/bridge削除・archive / 明示purge: room削除"]
  Room -->|"失敗"| Keep
  Room --> Owned["外部pane復元・自分のMCP/exclude/生成物撤去"]
  Owned --> End["endpoint索引・.team撤去→done結果"]
  Owned -->|"途中失敗"| Partial["incomplete結果。実際の残存物から同じ入口で再確認"]
```

[描画SVG](figures/operations-2.svg)

`step`はdone/failed/skippedをstepsへ蓄積し、catchはresultをerrorへ付けCLIへ返す。初期ログ控えに失敗しても停止工程は進め、後でincompleteとして足場を残す。最後の所有物撤去は複数file操作なので途中中断は一括rollbackではない。親harnessと他projectで使用中のglobal接続を止めない。通常解散はroom/Lattice storeを残す。`--purge`でも既存Lattice資材を無条件削除せず、setup-stateの所有記録に従う。

## 配布と本番の異なる終端

`package.json`がbin/filesを所有し、`room/Dockerfile`がserverの相対import一式とCA検査を持つ。新しいweb-ui/member-viewはDockerへ、diagnosticsを含む3moduleはnpmへ同梱する。`prepublish.mjs`はruntime-contract→verifyReleaseCommit（HEADがorigin既定branch祖先/clean）→client diagnosticsの順。npm publish実行時にこのgateを通り、registry公開はその後。候補branchのlocal packを公開gate合格として扱わない。

`.github/workflows/ci.yml`→製品所有product-full-ciが、Markdownだけなら文書確認、製品差分なら`classify`（`testgate check-mac-scope`による`.testgate-mac.json`・workflow検査）→`linux`（`linux-workstation`全試験）・独立`windows`→`linux`成功後の`macos`（`.testgate-mac.json`のmacOS固有試験、`macos_full`手動指定時のみ全件）→`gate`で検証する。`ownership`も`check-mac-scope --workflows-only`を検証する。ローカルのrun-product-ci成功はそのホスト/依存版での範囲に限る。`FACTORY_CI_JOBS`は利用可能CPUから設定するが、共有runner内部の管理は対象外。

`deploy-room.py`はflock→pending永続化→compose up→15回まで受入→current/previous/accepted保存→cleanup。受入はimage本人、履歴prefix、公開room集合、空POSTの400/誤token403、公開SSE pingを確認する。empty historyの時は認証/SSE probeを行うroomがない。cleanupはmount/current/previous/全候補archiveを先に確認し、参照が変われば削除を止める。accepted/deferred=exit3は受入済みserviceをrollbackしない。受入前失敗=exit1はpendingを保持する。明示の途中取消APIや自動rollbackはない。

受入比較用の履歴prefixは実行中のメモリにあり、pendingへ永続保存するのはprevious imageとexpected image IDである。process中断後にpendingから履歴prefixまで復元できると扱わない。

`restore-env.py`はop runで解決したtokenを検証し600/O_EXCLで新規作成する。既存.envを置換しない。--checkは同じ内容/権限を一時directoryで確認して撤去し、値やdigestを出さない。Composeは既存volume、CaddyはSSE flush_interval=-1を使う。QNAP実archive/履歴seed、実削除、実復元は次配備の未実測条件のまま維持する。
