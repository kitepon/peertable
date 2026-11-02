# 初期調査台帳

対象base `ab7474518da50e02e2e18fb5b62a92969b78a456`。対象ファイル索引は148件。ファイル列挙・symbol抽出を精読/動作確認に数えない。各行の読取状態は静的読解についてで、今回の動作試験は全件未実施。

本文読取済も、全呼出し元の意味・全例外の検証済みを意味しない。`room/server.mjs`は主要実装を読んだがCSSの一部、wakeupには一部定義の未読が残る。OS adapterは出力省略箇所があり部分読取とした。

## 詳細化・実装前に残る調査

- `done.sh`の証跡binding/receipt・着地処理と入力抽出器、未読の互換wrapper/OS helper。資材更新・root/Codex/Cursor MCP・配置resolver・外部pane/plan入力は本文を読んだが未実行。
- template生成とruntime digest、package files、Docker COPY、sourceを読むfixtureが責務移動に与える影響。
- 信号停止と途中中断における残存状態を、正常な明示停止と区別する。現状に無い自動rollbackを追加しない。
- 変更窓口を決めた後の全caller/test/fixture/export。索引だけの試験はまだ一件も実行していない。
- 隣接製品内部は調査対象外。公開receipt/schema/CLIまでを照合する。

## ファイルとコードへの対応

全ファイルのbytes/SHAと関数索引は担当成果物 `artifacts/peertable-feature-map-20261102/initial-code-index.json`。以下は製品側の読書入口。

| 実ファイル | 行数 | 読取範囲 |
| --- | ---: | --- |
| [.github/workflows/ci.yml](../../.github/workflows/ci.yml) | 49 | 本文読取済（静的） |
| [.github/workflows/product-full-ci.yml](../../.github/workflows/product-full-ci.yml) | 142 | 索引のみ・未精読 |
| [.github/workflows/publish.yml](../../.github/workflows/publish.yml) | 31 | 本文読取済（静的） |
| [deploy/README.md](../../deploy/README.md) | 170 | 前回部分読取を再利用 |
| [deploy/caddy-peertable.snippet](../../deploy/caddy-peertable.snippet) | 11 | 索引のみ・未精読 |
| [deploy/compose.yaml](../../deploy/compose.yaml) | 22 | 索引のみ・未精読 |
| [deploy/deploy-room.py](../../deploy/deploy-room.py) | 235 | 前回部分読取を再利用 |
| [deploy/op.env.example](../../deploy/op.env.example) | 2 | 索引のみ・未精読 |
| [deploy/restore-env.py](../../deploy/restore-env.py) | 56 | 主要箇所読取・未読あり |
| [deploy/test_deploy.py](../../deploy/test_deploy.py) | 88 | 索引のみ・未精読 |
| [deploy/test_retention.py](../../deploy/test_retention.py) | 97 | 索引のみ・未精読 |
| [deploy/up.sh](../../deploy/up.sh) | 5 | 索引のみ・未精読 |
| [room/Dockerfile](../../room/Dockerfile) | 16 | 本文読取済（静的） |
| [room/client.mjs](../../room/client.mjs) | 474 | 本文読取済（静的） |
| [room/message-bounds.mjs](../../room/message-bounds.mjs) | 55 | 本文読取済（静的） |
| [room/parent-client.mjs](../../room/parent-client.mjs) | 63 | 本文読取済（静的） |
| [room/parent-client.test.mjs](../../room/parent-client.test.mjs) | 95 | 索引のみ・未精読 |
| [room/parent-kind.mjs](../../room/parent-kind.mjs) | 3 | 本文読取済（静的） |
| [room/server.mjs](../../room/server.mjs) | 1020 | 主要箇所読取・未読あり |
| [room/smoke-client.mjs](../../room/smoke-client.mjs) | 56 | 索引のみ・未精読 |
| [scripts/ci-contract.test.mjs](../../scripts/ci-contract.test.mjs) | 71 | 前回部分読取を再利用 |
| [scripts/docs-contract.test.mjs](../../scripts/docs-contract.test.mjs) | 139 | 主要箇所読取・未読あり |
| [scripts/markdown-link-targets.mjs](../../scripts/markdown-link-targets.mjs) | 91 | 索引のみ・未精読 |
| [scripts/prepublish.mjs](../../scripts/prepublish.mjs) | 18 | 前回部分読取を再利用 |
| [scripts/run-product-ci.mjs](../../scripts/run-product-ci.mjs) | 46 | 本文読取済（静的） |
| [scripts/verify-release-commit.mjs](../../scripts/verify-release-commit.mjs) | 61 | 本文読取済（静的） |
| [skill/02_models.snapshot.md](../../skill/02_models.snapshot.md) | 38 | 索引のみ・未精読 |
| [skill/SKILL.md](../../skill/SKILL.md) | 226 | 索引のみ・未精読 |
| [skill/launchd/dev.kitepon.peertable-bridges.plist](../../skill/launchd/dev.kitepon.peertable-bridges.plist) | 20 | 索引のみ・未精読 |
| [skill/scripts/aiterm-client.mjs](../../skill/scripts/aiterm-client.mjs) | 62 | 本文読取済（静的） |
| [skill/scripts/alarm-bridge.mjs](../../skill/scripts/alarm-bridge.mjs) | 138 | 本文読取済（静的） |
| [skill/scripts/alarm-condition.mjs](../../skill/scripts/alarm-condition.mjs) | 7 | 本文読取済（静的） |
| [skill/scripts/alarm-set.sh](../../skill/scripts/alarm-set.sh) | 40 | 索引のみ・未精読 |
| [skill/scripts/alarm-write.mjs](../../skill/scripts/alarm-write.mjs) | 27 | 本文読取済（静的） |
| [skill/scripts/archive-room-log.py](../../skill/scripts/archive-room-log.py) | 65 | 索引のみ・未精読 |
| [skill/scripts/bridge-record-live.mjs](../../skill/scripts/bridge-record-live.mjs) | 39 | 本文読取済（静的） |
| [skill/scripts/change-effort.sh](../../skill/scripts/change-effort.sh) | 15 | 索引のみ・未精読 |
| [skill/scripts/change-seat.mjs](../../skill/scripts/change-seat.mjs) | 87 | 前回部分読取を再利用 |
| [skill/scripts/change-seat.sh](../../skill/scripts/change-seat.sh) | 4 | 索引のみ・未精読 |
| [skill/scripts/change-seat.test.mjs](../../skill/scripts/change-seat.test.mjs) | 149 | 索引のみ・未精読 |
| [skill/scripts/cli.mjs](../../skill/scripts/cli.mjs) | 85 | 前回部分読取を再利用 |
| [skill/scripts/codex-parent-watch.sh](../../skill/scripts/codex-parent-watch.sh) | 8 | 索引のみ・未精読 |
| [skill/scripts/codex-seat-toml.mjs](../../skill/scripts/codex-seat-toml.mjs) | 6 | 索引のみ・未精読 |
| [skill/scripts/doctor.mjs](../../skill/scripts/doctor.mjs) | 60 | 本文読取済（静的） |
| [skill/scripts/doctor.sh](../../skill/scripts/doctor.sh) | 4 | 索引のみ・未精読 |
| [skill/scripts/ensure-all-bridges.mjs](../../skill/scripts/ensure-all-bridges.mjs) | 43 | 索引のみ・未精読 |
| [skill/scripts/ensure-all-bridges.sh](../../skill/scripts/ensure-all-bridges.sh) | 4 | 索引のみ・未精読 |
| [skill/scripts/ensure-bridge.mjs](../../skill/scripts/ensure-bridge.mjs) | 11 | 索引のみ・未精読 |
| [skill/scripts/ensure-bridge.sh](../../skill/scripts/ensure-bridge.sh) | 4 | 索引のみ・未精読 |
| [skill/scripts/ensure-codex-room-mcp.mjs](../../skill/scripts/ensure-codex-room-mcp.mjs) | 160 | 本文読取済（静的） |
| [skill/scripts/ensure-cursor-room-mcp.mjs](../../skill/scripts/ensure-cursor-room-mcp.mjs) | 166 | 本文読取済（静的） |
| [skill/scripts/ensure-cursor-room-mcp.test.mjs](../../skill/scripts/ensure-cursor-room-mcp.test.mjs) | 100 | 索引のみ・未精読 |
| [skill/scripts/ensure-project-runtime.mjs](../../skill/scripts/ensure-project-runtime.mjs) | 88 | 本文読取済（静的） |
| [skill/scripts/ensure-project-runtime.sh](../../skill/scripts/ensure-project-runtime.sh) | 4 | 索引のみ・未精読 |
| [skill/scripts/ensure-project-runtime.test.mjs](../../skill/scripts/ensure-project-runtime.test.mjs) | 45 | 索引のみ・未精読 |
| [skill/scripts/ensure-room-mcp.mjs](../../skill/scripts/ensure-room-mcp.mjs) | 48 | 索引のみ・未精読 |
| [skill/scripts/external-pane.mjs](../../skill/scripts/external-pane.mjs) | 56 | 本文読取済（静的） |
| [skill/scripts/grok-seat-config.mjs](../../skill/scripts/grok-seat-config.mjs) | 47 | 索引のみ・未精読 |
| [skill/scripts/install-skill.mjs](../../skill/scripts/install-skill.mjs) | 89 | 本文読取済（静的） |
| [skill/scripts/install-skill.test.mjs](../../skill/scripts/install-skill.test.mjs) | 84 | 索引のみ・未精読 |
| [skill/scripts/kickoff-gate.mjs](../../skill/scripts/kickoff-gate.mjs) | 82 | 本文読取済（静的） |
| [skill/scripts/launch-seat.mjs](../../skill/scripts/launch-seat.mjs) | 198 | 前回部分読取を再利用 |
| [skill/scripts/launch-seat.sh](../../skill/scripts/launch-seat.sh) | 4 | 索引のみ・未精読 |
| [skill/scripts/launch-seat.test.mjs](../../skill/scripts/launch-seat.test.mjs) | 216 | 索引のみ・未精読 |
| [skill/scripts/leave-seat.mjs](../../skill/scripts/leave-seat.mjs) | 50 | 前回部分読取を再利用 |
| [skill/scripts/leave-seat.sh](../../skill/scripts/leave-seat.sh) | 4 | 索引のみ・未精読 |
| [skill/scripts/leave-seat.test.mjs](../../skill/scripts/leave-seat.test.mjs) | 76 | 索引のみ・未精読 |
| [skill/scripts/legacy-entry.mjs](../../skill/scripts/legacy-entry.mjs) | 33 | 本文読取済（静的） |
| [skill/scripts/make-plan-input.mjs](../../skill/scripts/make-plan-input.mjs) | 101 | 本文読取済（静的） |
| [skill/scripts/parent-caller.mjs](../../skill/scripts/parent-caller.mjs) | 36 | 本文読取済（静的） |
| [skill/scripts/parent-connect.mjs](../../skill/scripts/parent-connect.mjs) | 240 | 本文読取済（静的） |
| [skill/scripts/parent-delivery.mjs](../../skill/scripts/parent-delivery.mjs) | 225 | 前回部分読取を再利用 |
| [skill/scripts/parent-delivery.test.mjs](../../skill/scripts/parent-delivery.test.mjs) | 290 | 索引のみ・未精読 |
| [skill/scripts/parent-join.sh](../../skill/scripts/parent-join.sh) | 4 | 索引のみ・未精読 |
| [skill/scripts/parent-platform-atomic.test.mjs](../../skill/scripts/parent-platform-atomic.test.mjs) | 35 | 索引のみ・未精読 |
| [skill/scripts/parent-platform-darwin-exit.test.mjs](../../skill/scripts/parent-platform-darwin-exit.test.mjs) | 40 | 索引のみ・未精読 |
| [skill/scripts/parent-platform-unlinked-executable.test.mjs](../../skill/scripts/parent-platform-unlinked-executable.test.mjs) | 32 | 索引のみ・未精読 |
| [skill/scripts/parent-platform.mjs](../../skill/scripts/parent-platform.mjs) | 187 | 主要箇所読取・未読あり |
| [skill/scripts/parent-prepare.mjs](../../skill/scripts/parent-prepare.mjs) | 22 | 主要箇所読取・未読あり |
| [skill/scripts/parent-process.mjs](../../skill/scripts/parent-process.mjs) | 85 | 主要箇所読取・未読あり |
| [skill/scripts/parent-process.test.mjs](../../skill/scripts/parent-process.test.mjs) | 71 | 索引のみ・未精読 |
| [skill/scripts/parent-runtime.mjs](../../skill/scripts/parent-runtime.mjs) | 155 | 本文読取済（静的） |
| [skill/scripts/parent-steer.mjs](../../skill/scripts/parent-steer.mjs) | 56 | 本文読取済（静的） |
| [skill/scripts/parent-watch-logic.mjs](../../skill/scripts/parent-watch-logic.mjs) | 44 | 索引のみ・未精読 |
| [skill/scripts/parent-watch.mjs](../../skill/scripts/parent-watch.mjs) | 499 | 本文読取済（静的） |
| [skill/scripts/parent-windows-files.mjs](../../skill/scripts/parent-windows-files.mjs) | 43 | 主要箇所読取・未読あり |
| [skill/scripts/parent-windows-process.mjs](../../skill/scripts/parent-windows-process.mjs) | 61 | 主要箇所読取・未読あり |
| [skill/scripts/parent-windows-process.test.mjs](../../skill/scripts/parent-windows-process.test.mjs) | 51 | 索引のみ・未精読 |
| [skill/scripts/peertable-parent-claude-hook.mjs](../../skill/scripts/peertable-parent-claude-hook.mjs) | 5 | 索引のみ・未精読 |
| [skill/scripts/peertable-parent-codex-hook.mjs](../../skill/scripts/peertable-parent-codex-hook.mjs) | 5 | 索引のみ・未精読 |
| [skill/scripts/peertable-parent-cursor-hook.mjs](../../skill/scripts/peertable-parent-cursor-hook.mjs) | 5 | 索引のみ・未精読 |
| [skill/scripts/peertable-parent-receive.mjs](../../skill/scripts/peertable-parent-receive.mjs) | 6 | 索引のみ・未精読 |
| [skill/scripts/pid-alive.mjs](../../skill/scripts/pid-alive.mjs) | 10 | 索引のみ・未精読 |
| [skill/scripts/platform/windows/import-specifier.mjs](../../skill/scripts/platform/windows/import-specifier.mjs) | 6 | 索引のみ・未精読 |
| [skill/scripts/platform/windows/normalize-read-line.mjs](../../skill/scripts/platform/windows/normalize-read-line.mjs) | 7 | 索引のみ・未精読 |
| [skill/scripts/platform/windows/observe-pid-command.mjs](../../skill/scripts/platform/windows/observe-pid-command.mjs) | 30 | 索引のみ・未精読 |
| [skill/scripts/platform/windows/parent-member-json.mjs](../../skill/scripts/platform/windows/parent-member-json.mjs) | 11 | 索引のみ・未精読 |
| [skill/scripts/platform/windows/register-parent-member.mjs](../../skill/scripts/platform/windows/register-parent-member.mjs) | 2 | 索引のみ・未精読 |
| [skill/scripts/platform/windows/resolve-lattice-command.mjs](../../skill/scripts/platform/windows/resolve-lattice-command.mjs) | 43 | 索引のみ・未精読 |
| [skill/scripts/platform/windows/resolve-lattice-contracts.mjs](../../skill/scripts/platform/windows/resolve-lattice-contracts.mjs) | 9 | 索引のみ・未精読 |
| [skill/scripts/platform/windows/write-setup-state.mjs](../../skill/scripts/platform/windows/write-setup-state.mjs) | 31 | 索引のみ・未精読 |
| [skill/scripts/post-message.mjs](../../skill/scripts/post-message.mjs) | 57 | 索引のみ・未精読 |
| [skill/scripts/project-runtime.mjs](../../skill/scripts/project-runtime.mjs) | 108 | 本文読取済（静的） |
| [skill/scripts/project-runtime.test.mjs](../../skill/scripts/project-runtime.test.mjs) | 68 | 索引のみ・未精読 |
| [skill/scripts/project-scaffold.mjs](../../skill/scripts/project-scaffold.mjs) | 180 | 本文読取済（静的） |
| [skill/scripts/project-scaffold.test.mjs](../../skill/scripts/project-scaffold.test.mjs) | 140 | 索引のみ・未精読 |
| [skill/scripts/pull-attach-input.mjs](../../skill/scripts/pull-attach-input.mjs) | 53 | 本文読取済（静的） |
| [skill/scripts/refresh-seat-identity.mjs](../../skill/scripts/refresh-seat-identity.mjs) | 100 | 索引のみ・未精読 |
| [skill/scripts/remove-managed-room-mcp.mjs](../../skill/scripts/remove-managed-room-mcp.mjs) | 75 | 本文読取済（静的） |
| [skill/scripts/resolve-seat-placement.mjs](../../skill/scripts/resolve-seat-placement.mjs) | 189 | 本文読取済（静的） |
| [skill/scripts/resume.sh](../../skill/scripts/resume.sh) | 4 | 索引のみ・未精読 |
| [skill/scripts/room-api.mjs](../../skill/scripts/room-api.mjs) | 28 | 本文読取済（静的） |
| [skill/scripts/room-mcp-config.mjs](../../skill/scripts/room-mcp-config.mjs) | 24 | 本文読取済（静的） |
| [skill/scripts/room-public-session.test.mjs](../../skill/scripts/room-public-session.test.mjs) | 79 | 索引のみ・未精読 |
| [skill/scripts/runtime-contract.test.mjs](../../skill/scripts/runtime-contract.test.mjs) | 97 | 索引のみ・未精読 |
| [skill/scripts/runtime-digest.mjs](../../skill/scripts/runtime-digest.mjs) | 29 | 主要箇所読取・未読あり |
| [skill/scripts/runtime-launch-command.mjs](../../skill/scripts/runtime-launch-command.mjs) | 19 | 索引のみ・未精読 |
| [skill/scripts/runtime-launch-command.test.mjs](../../skill/scripts/runtime-launch-command.test.mjs) | 32 | 索引のみ・未精読 |
| [skill/scripts/seat-approval.mjs](../../skill/scripts/seat-approval.mjs) | 24 | 主要箇所読取・未読あり |
| [skill/scripts/seat-approval.test.mjs](../../skill/scripts/seat-approval.test.mjs) | 43 | 索引のみ・未精読 |
| [skill/scripts/seat-credential.mjs](../../skill/scripts/seat-credential.mjs) | 118 | 主要箇所読取・未読あり |
| [skill/scripts/seat-identity.mjs](../../skill/scripts/seat-identity.mjs) | 30 | 本文読取済（静的） |
| [skill/scripts/seat-launch-phase.mjs](../../skill/scripts/seat-launch-phase.mjs) | 11 | 主要箇所読取・未読あり |
| [skill/scripts/seat-observer.mjs](../../skill/scripts/seat-observer.mjs) | 55 | 前回部分読取を再利用 |
| [skill/scripts/seat-observer.test.mjs](../../skill/scripts/seat-observer.test.mjs) | 58 | 索引のみ・未精読 |
| [skill/scripts/seat-session.mjs](../../skill/scripts/seat-session.mjs) | 17 | 本文読取済（静的） |
| [skill/scripts/seat-status-bridge.mjs](../../skill/scripts/seat-status-bridge.mjs) | 370 | 本文読取済（静的） |
| [skill/scripts/seat-usage.mjs](../../skill/scripts/seat-usage.mjs) | 141 | 本文読取済（静的） |
| [skill/scripts/set-mission.sh](../../skill/scripts/set-mission.sh) | 107 | 索引のみ・未精読 |
| [skill/scripts/setup.sh](../../skill/scripts/setup.sh) | 4 | 索引のみ・未精読 |
| [skill/scripts/teardown.mjs](../../skill/scripts/teardown.mjs) | 135 | 前回部分読取を再利用 |
| [skill/scripts/teardown.sh](../../skill/scripts/teardown.sh) | 4 | 索引のみ・未精読 |
| [skill/scripts/teardown.test.mjs](../../skill/scripts/teardown.test.mjs) | 62 | 索引のみ・未精読 |
| [skill/scripts/todo-extraction-from-plan.mjs](../../skill/scripts/todo-extraction-from-plan.mjs) | 206 | 索引のみ・未精読 |
| [skill/scripts/upgrade-team-assets.mjs](../../skill/scripts/upgrade-team-assets.mjs) | 269 | 本文読取済（静的） |
| [skill/scripts/upgrade-team-assets.sh](../../skill/scripts/upgrade-team-assets.sh) | 3 | 索引のみ・未精読 |
| [skill/scripts/wakeup-bridge.mjs](../../skill/scripts/wakeup-bridge.mjs) | 774 | 主要箇所読取・未読あり |
| [skill/scripts/wakeup-delivery.mjs](../../skill/scripts/wakeup-delivery.mjs) | 80 | 本文読取済（静的） |
| [skill/scripts/wakeup-delivery.test.mjs](../../skill/scripts/wakeup-delivery.test.mjs) | 53 | 索引のみ・未精読 |
| [skill/templates/charter.md](../../skill/templates/charter.md) | 20 | 索引のみ・未精読 |
| [skill/templates/done.sh](../../skill/templates/done.sh) | 579 | 主要箇所読取・未読あり |
| [skill/templates/gen-plan.mjs](../../skill/templates/gen-plan.mjs) | 43 | 本文読取済（静的） |
| [skill/templates/independence-refresh.sh](../../skill/templates/independence-refresh.sh) | 23 | 索引のみ・未精読 |
| [skill/templates/mcp.json](../../skill/templates/mcp.json) | 5 | 索引のみ・未精読 |
| [skill/templates/member-standalone.md](../../skill/templates/member-standalone.md) | 61 | 索引のみ・未精読 |
| [skill/templates/member.md](../../skill/templates/member.md) | 165 | 索引のみ・未精読 |
| [skill/templates/parent.md](../../skill/templates/parent.md) | 128 | 索引のみ・未精読 |
| [skill/templates/tasks.md](../../skill/templates/tasks.md) | 8 | 索引のみ・未精読 |
