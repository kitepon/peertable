# 実ファイル・関数の索引

各機能図の対応表からこの索引へ進み、実ファイルへ辿る。これはソースから生成し、最終確認で誤った項目を除いたsymbol索引であり、全分岐の精読や動作試験の証明ではない。読取・実測の範囲は[確認範囲](verification.md)を参照。

| file | 関数・入口 |
| --- | --- |
| [deploy/deploy-room.py](../../deploy/deploy-room.py) | docker, inspect, save_state, image_ref, read_api, histories, accept, verify_archive, removable, inventory, cleanup, deploy, main |
| [deploy/restore-env.py](../../deploy/restore-env.py) | write_private, main |
| [deploy/up.sh](../../deploy/up.sh) | CLI/main script |
| [room/client.mjs](../../room/client.mjs) | observeSelf, subscribe, CallToolRequestSchema handler |
| [room/diagnostics.mjs](../../room/diagnostics.mjs) | runDiagnostics |
| [room/member-view.mjs](../../room/member-view.mjs) | STATUS_STALE_MS, effectiveStatus, compactActivity, memberActivity, isTuiDeliveryTarget |
| [room/message-bounds.mjs](../../room/message-bounds.mjs) | truncateUtf8, boundedUnread, boundedRecent |
| [room/parent-client.mjs](../../room/parent-client.mjs) | runParentClient |
| [room/parent-kind.mjs](../../room/parent-kind.mjs) | isParentMember, parentRecipients |
| [room/server.mjs](../../room/server.mjs) | rowToMember, putMember, normalizeMemberMeta, loadRoom, readMessages, classifyDeniedWrite, bridgeHealth, readActivityMessages, deliveryPlanFor, parentName, normalizeAudience, emitMember, post, http.createServer routes |
| [room/smoke-client.mjs](../../room/smoke-client.mjs) | send, wait（旧stdio smoke補助入口、現行製品runnerの通常入口ではない） |
| [room/web-ui.mjs](../../room/web-ui.mjs) | UI, inline, md, render, renderBridges, refreshMembers, hideMeta, showMeta, markActive, isCompletion, celebrate, apply, catchUp, connect, INDEX |
| [scripts/markdown-link-targets.mjs](../../scripts/markdown-link-targets.mjs) | markdownLinkTargets, relativeMarkdownTarget, htmlLinkTargets, walkMarkdown, walkHtml |
| [scripts/prepublish.mjs](../../scripts/prepublish.mjs) | CLI/main script |
| [scripts/run-product-ci.mjs](../../scripts/run-product-ci.mjs) | run, scriptsWithExtension |
| [scripts/verify-release-commit.mjs](../../scripts/verify-release-commit.mjs) | verifyReleaseCommit |
| [skill/scripts/aiterm-client.mjs](../../skill/scripts/aiterm-client.mjs) | AitermClient.connect/call/structured/requireUnifiedSend/sessions/observe/close |
| [skill/scripts/alarm-bridge.mjs](../../skill/scripts/alarm-bridge.mjs) | stopRecorded, wake, tick |
| [skill/scripts/alarm-condition.mjs](../../skill/scripts/alarm-condition.mjs) | latticeTaskAvailable |
| [skill/scripts/alarm-set.sh](../../skill/scripts/alarm-set.sh) | CLI/main script |
| [skill/scripts/alarm-write.mjs](../../skill/scripts/alarm-write.mjs) | CLI/main script |
| [skill/scripts/archive-room-log.py](../../skill/scripts/archive-room-log.py) | fetch, main |
| [skill/scripts/bridge-record-live.mjs](../../skill/scripts/bridge-record-live.mjs) | bridgeRecordLive, updateBridgeProgress |
| [skill/scripts/change-effort.sh](../../skill/scripts/change-effort.sh) | CLI/main script |
| [skill/scripts/change-seat.mjs](../../skill/scripts/change-seat.mjs) | validateTarget, changeSeat |
| [skill/scripts/change-seat.sh](../../skill/scripts/change-seat.sh) | CLI/main script |
| [skill/scripts/cli.mjs](../../skill/scripts/cli.mjs) | projectOptions |
| [skill/scripts/codex-parent-watch.sh](../../skill/scripts/codex-parent-watch.sh) | CLI/main script |
| [skill/scripts/codex-seat-toml.mjs](../../skill/scripts/codex-seat-toml.mjs) | repairSplicedBegin |
| [skill/scripts/doctor.mjs](../../skill/scripts/doctor.mjs) | diagnoseProject |
| [skill/scripts/doctor.sh](../../skill/scripts/doctor.sh) | CLI/main script |
| [skill/scripts/ensure-all-bridges.mjs](../../skill/scripts/ensure-all-bridges.mjs) | CLI/main script |
| [skill/scripts/ensure-all-bridges.sh](../../skill/scripts/ensure-all-bridges.sh) | CLI/main script |
| [skill/scripts/ensure-bridge.mjs](../../skill/scripts/ensure-bridge.mjs) | CLI/main script |
| [skill/scripts/ensure-bridge.sh](../../skill/scripts/ensure-bridge.sh) | CLI/main script |
| [skill/scripts/ensure-codex-room-mcp.mjs](../../skill/scripts/ensure-codex-room-mcp.mjs) | atomicWrite, markerRange, expectedBlock, gitExcludePath, ensureExclude, removeExclude |
| [skill/scripts/ensure-cursor-room-mcp.mjs](../../skill/scripts/ensure-cursor-room-mcp.mjs) | expectedCursorRoomMcp, isExpectedCursorRoomMcp, readJson, atomicWrite, regularFile, cursorConfig, readMarker, readConfig, ensureCursorRoomMcp, removeCursorRoomMcp |
| [skill/scripts/ensure-project-runtime.mjs](../../skill/scripts/ensure-project-runtime.mjs) | bridgeKinds, bridgeSession, ensureBridge, ensureProjectRuntime |
| [skill/scripts/ensure-project-runtime.sh](../../skill/scripts/ensure-project-runtime.sh) | CLI/main script |
| [skill/scripts/ensure-room-mcp.mjs](../../skill/scripts/ensure-room-mcp.mjs) | CLI/main script |
| [skill/scripts/external-pane.mjs](../../skill/scripts/external-pane.mjs) | storeProjectId |
| [skill/scripts/grok-seat-config.mjs](../../skill/scripts/grok-seat-config.mjs) | CLI/main script |
| [skill/scripts/install-skill.mjs](../../skill/scripts/install-skill.mjs) | clients, packageRoot, ownedLink, inspectSkill, installSkill, skillCommand |
| [skill/scripts/kickoff-gate.mjs](../../skill/scripts/kickoff-gate.mjs) | CLI/main script |
| [skill/scripts/launch-seat.mjs](../../skill/scripts/launch-seat.mjs) | prepareHarness, preflightCursor, launchSeat |
| [skill/scripts/launch-seat.sh](../../skill/scripts/launch-seat.sh) | CLI/main script |
| [skill/scripts/leave-seat.mjs](../../skill/scripts/leave-seat.mjs) | leaveSeat |
| [skill/scripts/leave-seat.sh](../../skill/scripts/leave-seat.sh) | CLI/main script |
| [skill/scripts/legacy-entry.mjs](../../skill/scripts/legacy-entry.mjs) | CLI/main script |
| [skill/scripts/make-plan-input.mjs](../../skill/scripts/make-plan-input.mjs) | CLI/main script |
| [skill/scripts/parent-caller.mjs](../../skill/scripts/parent-caller.mjs) | registerEndpoint, forgetEndpoint, endpointById, endpointsFor, verifyCaller |
| [skill/scripts/parent-connect.mjs](../../skill/scripts/parent-connect.mjs) | parentRegistration, grokMcpBlock, ownsParentConnection, removeLegacyHooks, tomlHeaderKeys, ownedTomlBlock, ownedTomlValues, replaceOwnedToml, backup, writeText, withCodexConfig, codexOwnedEntry, removeCodexConfiguration, connectParent, connectCommand |
| [skill/scripts/parent-delivery.mjs](../../skill/scripts/parent-delivery.mjs) | digest, eventKinds, withParentLock, ParentSpool, readEmittedBy, renderDelivery, transact, saveEvent, saveCursor, deliverReady, syncStates, rebind, flushReceipts, settle |
| [skill/scripts/parent-join.sh](../../skill/scripts/parent-join.sh) | CLI/main script |
| [skill/scripts/parent-platform.mjs](../../skill/scripts/parent-platform.mjs) | parentHome, failure, readJson, readHookEvent, atomicJson, psQuote, posixQuote, shellCommand, hookCommand, windowsArgumentList, processIdentity, sameProcess, processDescendsFrom, processHarness, harnessProcess, codexPackageExecutable, resolveExecutable |
| [skill/scripts/parent-prepare.mjs](../../skill/scripts/parent-prepare.mjs) | prepareParent |
| [skill/scripts/parent-process.mjs](../../skill/scripts/parent-process.mjs) | parseWmiResult, readHandshake, launchDetached |
| [skill/scripts/parent-runtime.mjs](../../skill/scripts/parent-runtime.mjs) | setupFor, parentMemberRecord, actorEnvironment, credentialFor, projectEndpoints, stopOwnedProcess, stopEndpoint, migrateLegacy, startEndpoint, joinEndpoint, parentRuntimeStatus |
| [skill/scripts/parent-steer.mjs](../../skill/scripts/parent-steer.mjs) | parentServerName, PEERTABLE_PROFILE, entries, clientHarness, parentFromRequest |
| [skill/scripts/parent-watch-logic.mjs](../../skill/scripts/parent-watch-logic.mjs) | latticeStaffingChanged, tableStallUpdate, addressedToParent |
| [skill/scripts/parent-watch.mjs](../../skill/scripts/parent-watch.mjs) | readLatticeState, loadState, saveState, readJson, ensurePrimed, stopPid, acquireLock, releaseLock, exitWhenParentStdinCloses, logQuiet, writeEvent, acceptLatticeState, postParentReceipt, acceptMessage, checkStall, maintainReceiver, catchUp |
| [skill/scripts/parent-windows-files.mjs](../../skill/scripts/parent-windows-files.mjs) | windowsApi, replaceWindowsFile |
| [skill/scripts/parent-windows-process.mjs](../../skill/scripts/parent-windows-process.mjs) | windowsApi, startedFromFileTime, windowsProcessState, sameWindowsProcess |
| [skill/scripts/peertable-parent-claude-hook.mjs](../../skill/scripts/peertable-parent-claude-hook.mjs) | CLI/main script |
| [skill/scripts/peertable-parent-codex-hook.mjs](../../skill/scripts/peertable-parent-codex-hook.mjs) | CLI/main script |
| [skill/scripts/peertable-parent-cursor-hook.mjs](../../skill/scripts/peertable-parent-cursor-hook.mjs) | CLI/main script |
| [skill/scripts/peertable-parent-receive.mjs](../../skill/scripts/peertable-parent-receive.mjs) | CLI/main script |
| [skill/scripts/pid-alive.mjs](../../skill/scripts/pid-alive.mjs) | CLI/main script |
| [skill/scripts/platform/windows/import-specifier.mjs](../../skill/scripts/platform/windows/import-specifier.mjs) | windowsImportSpecifier |
| [skill/scripts/platform/windows/normalize-read-line.mjs](../../skill/scripts/platform/windows/normalize-read-line.mjs) | CLI/main script |
| [skill/scripts/platform/windows/observe-pid-command.mjs](../../skill/scripts/platform/windows/observe-pid-command.mjs) | parseWindowsCreationDate, observeWindowsPidCommand |
| [skill/scripts/platform/windows/parent-member-json.mjs](../../skill/scripts/platform/windows/parent-member-json.mjs) | parentMember |
| [skill/scripts/platform/windows/register-parent-member.mjs](../../skill/scripts/platform/windows/register-parent-member.mjs) | CLI/main script |
| [skill/scripts/platform/windows/resolve-lattice-command.mjs](../../skill/scripts/platform/windows/resolve-lattice-command.mjs) | resolveWindowsCommand, resolveWindowsLatticeCommand |
| [skill/scripts/platform/windows/resolve-lattice-contracts.mjs](../../skill/scripts/platform/windows/resolve-lattice-contracts.mjs) | resolveWindowsLatticeContracts |
| [skill/scripts/platform/windows/write-setup-state.mjs](../../skill/scripts/platform/windows/write-setup-state.mjs) | CLI/main script |
| [skill/scripts/post-message.mjs](../../skill/scripts/post-message.mjs) | CLI/main script |
| [skill/scripts/project-runtime.mjs](../../skill/scripts/project-runtime.mjs) | seatsToResume, verifyProjectRuntime, setupProject, resumeProject |
| [skill/scripts/project-scaffold.mjs](../../skill/scripts/project-scaffold.mjs) | fail, readJson, writeJson, projectPath, readSetup, runScript, excludePath, addExclude, removeExclude, ensureProjectRoomMcp, scaffoldProject |
| [skill/scripts/pull-attach-input.mjs](../../skill/scripts/pull-attach-input.mjs) | CLI/main script |
| [skill/scripts/refresh-seat-identity.mjs](../../skill/scripts/refresh-seat-identity.mjs) | refreshSeatRecord, utcRecordedAt |
| [skill/scripts/remove-managed-room-mcp.mjs](../../skill/scripts/remove-managed-room-mcp.mjs) | CLI/main script |
| [skill/scripts/resolve-seat-placement.mjs](../../skill/scripts/resolve-seat-placement.mjs) | findModelsDoc, parseLedger, listOfficialRoles, harnessFromSlug, resolveSeatIdentity |
| [skill/scripts/resume.sh](../../skill/scripts/resume.sh) | CLI/main script |
| [skill/scripts/room-api.mjs](../../skill/scripts/room-api.mjs) | RoomApi |
| [skill/scripts/room-mcp-config.mjs](../../skill/scripts/room-mcp-config.mjs) | expectedRoomMcp, isExpectedRoomMcp, isPeertableRoomMcp |
| [skill/scripts/runtime-digest.mjs](../../skill/scripts/runtime-digest.mjs) | runtimeDigest, walk |
| [skill/scripts/runtime-launch-command.mjs](../../skill/scripts/runtime-launch-command.mjs) | runtimeLaunchCommand |
| [skill/scripts/seat-approval.mjs](../../skill/scripts/seat-approval.mjs) | passSeatApproval |
| [skill/scripts/seat-credential.mjs](../../skill/scripts/seat-credential.mjs) | CLI/main script |
| [skill/scripts/seat-identity.mjs](../../skill/scripts/seat-identity.mjs) | hashArgv, observePidCommand, parseWinCreationDate |
| [skill/scripts/seat-launch-phase.mjs](../../skill/scripts/seat-launch-phase.mjs) | isSeatLaunching, beginSeatLaunch, endSeatLaunch |
| [skill/scripts/seat-observer.mjs](../../skill/scripts/seat-observer.mjs) | SeatObserver.read/cycle |
| [skill/scripts/seat-session.mjs](../../skill/scripts/seat-session.mjs) | seatSessionId, findSeatSession |
| [skill/scripts/seat-status-bridge.mjs](../../skill/scripts/seat-status-bridge.mjs) | seats, send, serverKeepsStatus, nudgeIfDropped, patrolClaims, beatBridge, recordReady, tick, die, guardedTick |
| [skill/scripts/seat-usage.mjs](../../skill/scripts/seat-usage.mjs) | supportsMemberObservation, resolveLatticeExecutable, resolveLatticeInvocation, parsePostTokenEnvFile, resolvePostToken, decideBridgeContinuation, STOP_DECLARATION, patrolTargets, combineSeatLamp, parentWatchShouldNotify |
| [skill/scripts/set-mission.sh](../../skill/scripts/set-mission.sh) | CLI/main script |
| [skill/scripts/setup.sh](../../skill/scripts/setup.sh) | CLI/main script |
| [skill/scripts/teardown.mjs](../../skill/scripts/teardown.mjs) | landingReports, archiveLog, teardownProject |
| [skill/scripts/teardown.sh](../../skill/scripts/teardown.sh) | CLI/main script |
| [skill/scripts/todo-extraction-from-plan.mjs](../../skill/scripts/todo-extraction-from-plan.mjs) | usage, fail |
| [skill/scripts/upgrade-team-assets.mjs](../../skill/scripts/upgrade-team-assets.mjs) | fail, lstatOrNull, requireRegularFile, validateDirectory, validateTargetPath, templateText, sha256, renderMember, loadState, prepareRoomMcp, writeAtomically, main |
| [skill/scripts/upgrade-team-assets.sh](../../skill/scripts/upgrade-team-assets.sh) | CLI/main script |
| [skill/scripts/wakeup-bridge.mjs](../../skill/scripts/wakeup-bridge.mjs) | acquireStartupLock, readRecord, writeRecord, touchProgress, stopRecorded, beatBridge, notifyParentOfFailure, postReceipt, forgetSeat, reconcileSeats, refreshMembers, markReady, loadDeliveryState, saveDeliveryState, deliveryKey, recipientNames, advanceLastSeq, passKnownSeatApproval, wake, dispatch, flushSeat, dispatchNew, catchUp, onHeartbeat |
| [skill/scripts/wakeup-delivery.mjs](../../skill/scripts/wakeup-delivery.mjs) | BROADCAST_RECIPIENT, ROOM_UPDATE_FALLBACK, memberHarness, collapseWakeBody, formatWakeNotice, memberDeliveryMode, deliveryFailureCode, isWakeupBridgeTarget, isIdleSelfWake |

## 生成物・配布の入口

| file | 接続 |
| --- | --- |
| [done.sh](../../skill/templates/done.sh) | 証跡検証、feat着地、todo done、再読、compile/push、room通知。[資材の詳細](assets.md) |
| [independence-refresh.sh](../../skill/templates/independence-refresh.sh) | 引数/PEERTABLE_PLANとLATTICE_CLIを読む生成wrapper、witnessを検証し公開Lattice compileへ渡す |
| [gen-plan.mjs](../../skill/templates/gen-plan.mjs) | greeter固定例。一般setupや現在の工程正本ではない |
| [package.json](../../package.json) / [Dockerfile](../../room/Dockerfile) | bin/files/同梱依存とserver imageのCOPY |
| [publish.yml](../../.github/workflows/publish.yml) / [product-full-ci.yml](../../.github/workflows/product-full-ci.yml) | 公開hook・既定branch gateと製品所有3OS runner |
| [compose.yaml](../../deploy/compose.yaml) / [配備正本](../../deploy/README.md) | image・volume・秘密供給・復旧条件 |

`archive-room-log.py`は旧単独export補助。現行teardownのログ控えは`teardown.mjs:archiveLog`が所有する。wrapper/例示/履歴を、現在の主要経路にすべて含まれると読まない。
