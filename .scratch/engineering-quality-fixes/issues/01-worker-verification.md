# 01: Restore reliable native Worker recovery verification

**What to build:** Maintainers can run the standard root test command and the direct API command against the same isolated services and obtain a real, passing native stalled-job recovery check. Worker startup errors fail promptly with useful diagnostics and clean up without hanging.

**Blocked by:** None (can start immediately).

**Status:** resolved

**Source:** [Engineering Quality Fixes Spec](../spec.md), especially User Stories 1–4 and 18, the Worker implementation/testing decisions, and audit evidence in Further Notes. Read the full Spec; this ticket does not replace its shared acceptance and scope boundaries.

**Required reading:** [MVP product Spec](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [glossary](../../../GLOSSARY.md), [response-contract ADR](../../../docs/adr/0001-unified-api-response-contract.md), [CASL ADR](../../../docs/adr/0002-api-local-casl-authorization.md), and the completed [shared analysis submission ticket](../../code-structure-refactor/issues/01-shared-analysis-submission.md). This is a test execution/lifecycle repair with no product UI or dedicated prototype.

- [ ] Reproduce the root-versus-direct recovery result with fresh execution against verified isolated PostgreSQL and Redis. Establish what connection settings actually reach the parent test and spawned Worker; distinguish environment failure, early process exit, and genuine recovery failure using diagnostics.
- [ ] Make explicit test Redis configuration and the supported isolated fallback consistent between parent and child, through the standard commands. Keep runner environment forwarding narrow and relevant cache inputs accurate; do not require loose environment mode, hidden shell state, or a different command to pass.
- [ ] Ensure startup failure and already-exited-child cleanup settle promptly with the original failure available. Clean up timers, child processes, Workers, and connections on success and failure; demonstrate the observed failure path through the existing integration/process seam rather than a new private testing API.
- [ ] Verify native stalled-job recovery still kills an active Worker, recovers the job through BullMQ, and persists the expected completed result. Preserve ordinary retry, final-failure, superseded/duplicate result, manual-confirmation, Closed, and read-only assertions; no timeout increase or skipped case may substitute for the correction.
- [ ] Verify the recovery case with an explicit supported Redis address and with the optional setting omitted, through root and direct API execution. Verify invalid configuration cannot connect to a non-test service and fails visibly when supplied; retain existing isolation guards.
- [ ] Run the complete real API integration suite and standard root tests freshly, with intended integrations executed and zero test failures. Preserve deterministic external AI substitutes; make no paid provider calls. Keep shared services free of simultaneous browser/API runs.
- [ ] Run the shared lint, typecheck, and production-build checks. Record exact commands, safe target identities, test/file counts, skipped cases, cached tasks, and remaining inherited lint/browser failures. Browser failures assigned to Ticket 03 do not make this ticket's Worker acceptance pass or fail by implication; report them explicitly.
- [ ] Update current contributor/operational documentation only where the delivered test invocation or lifecycle needs explanation. Preserve product rules, queue configuration/guarantees, historical completion records, dependencies, and application architecture.

## Comments

- 2026-11-08: Published with the approved three-ticket remediation breakdown using `to-tickets`. Scope is specification and ticket publication only; implementation has not started.

## Answer

- Turbo `test` env now includes `TEST_REDIS_URL`; stalled-job child spawn forwards `TEST_REDIS_URL` (with the same fallback as the parent module).
- `readIsolatedTestDatabaseUrl` / `readIsolatedTestRedisUrl`（`apps/api/src/testing/isolated-test-env.ts`）：未配置时 `describe.skip`；**显式错误** URL 在连库前抛错，不再伪装成 skip。
- Stalled-job 子进程：用 `exitCode`/`waitForChildExit` 替代 `child.killed`；`waitForChildOutput` 释放监听；新增「启动失败」有界用例（不挂总超时）。
- `TEST_DATABASE_URL=… TEST_REDIS_URL=redis://127.0.0.1:56379/0 corepack pnpm test`（隔离库复位后）→ **API 205/205**；contracts **30/30**；web **55/55**。Worker integration 含 stalled recovery 与异常退出断言。
- Contributor note added in `docs/environment.md`.
