# 01: Preserve analysis submission behavior through one shared implementation

**What to build:** A Customer can create a Ticket and authorized staff can resubmit failed analysis with the same outcomes as today, while both entrypoints use one analysis-owned enqueue/failure implementation instead of maintaining duplicate reliability logic in HTTP handlers.

**Blocked by:** None (can start immediately).

**Status:** resolved

**Source:** [Code Structure Refactor Spec](../spec.md), especially analysis submission ownership, queue reliability boundaries, and Testing Decisions; User Stories 6–9, 14, and 27. Read the MVP product specification, engineering rules, architecture, glossary, response-contract ADR, and CASL ADR. This ticket includes its own implementation, regression evidence, and relevant documentation.

**Required reading:** [MVP product specification](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [glossary](../../../GLOSSARY.md), [response-contract ADR](../../../docs/adr/0001-unified-api-response-contract.md), and [CASL ADR](../../../docs/adr/0002-api-local-casl-authorization.md).

- [x] Re-establish the applicable lint/test baseline before changing behavior. Preserve public operation paths, methods, operationIds, request/response contracts, HTTP statuses, and error ordering.
- [x] Ticket creation and manual resubmission both delegate enqueue and detected enqueue-failure persistence to one analysis-owned implementation accepting committed identifiers and the required existing dependencies. Remove their duplicated persistence logic without adding a generic service, repository, factory, DI framework, or scheduler.
- [x] Preserve caller-specific results: a committed Ticket remains available after enqueue failure, and resubmission returns the existing submission representation, including its detected failed state where applicable. Preserve behavior when failure persistence itself is unavailable.
- [x] Submit only after commit, preserve job/submission identifiers and pending-only failure updates, and do not overwrite completed, processing, or superseded outcomes through an obsolete callback.
- [x] Preserve authorization, Closed handling, duplicate-submission rejection, and public read-only rejection before any queue submission. Retain transactional rechecks at execution time.
- [x] Keep queue names, payloads, retry/backoff, retention, Worker concurrency, provider configuration, timeout, and accepted database/queue atomicity gaps unchanged. Add no real AI call, fallback, outbox, scanner, or stronger delivery guarantee.
- [x] Verify both callers through the existing HTTP/application seam, extending coverage only where missing. Run real isolated PostgreSQL/Redis/Worker integration for relevant submission/failure/duplicate cases with deterministic external AI substitutes; skipped suites do not demonstrate preservation.
- [x] Update the relevant architecture description of analysis ownership without rewriting historical records or changing product rules and ADRs. Leave unrelated routing and Web organization to their own slices.
- [x] Run lint, typecheck, tests, and production build; fix introduced regressions and record inherited failures separately. Record actual executed integration coverage, cache use, and any unresolved failure. No per-extracted-file unit test is required.

## Comments

- 2026-11-06: Published from the user-approved six-ticket breakdown. Scope is ticket publication only; implementation has not started.

## Completion comments

- 2026-11-06: Added `apps/api/src/analysis/enqueue-ticket-analysis.ts` as the single analysis-owned implementation of enqueue plus detected enqueue-failure persistence. Ticket creation and manual resubmission now call it with committed `ticketId`/`submissionId` and the existing database/queue dependencies; the duplicated handler logic in `apps/api/src/app.ts` is removed. The helper preserves commit-before-enqueue ordering, the `analyze-ticket` job name, `submissionId` job id and identifier-only payload, and pending-only failure updates. Ticket creation ignores the returned failure; resubmission applies the detected `failed`/`provider_unavailable` state and `createdAt` to its response. If failure persistence is unavailable, both callers return their committed record unchanged.
- Added regression coverage through the existing HTTP seam in `apps/api/src/tickets/tickets.integration.test.ts` and `apps/api/src/analysis/resubmission.integration.test.ts`: stale enqueue-failure callbacks must not replace `processing`, `completed`, or `failed`/`timed_out` states (3 cases per caller), and unavailable failure persistence keeps the created ticket / pending resubmission. These run against real isolated PostgreSQL and Redis with deterministic queue substitutes; no real AI call was made.
- Updated `docs/architecture.md` with the analysis-submission ownership boundary. No queue configuration, schema, contract, dependency, or unrelated routing/Web change.
- Verification from the main worktree on merge commit `3aa050e`: `corepack pnpm typecheck` passed (7/7 tasks; turbo cache hits replayed, then a forced `--force` rerun passed 7/7); API suite passed 184/184 across 17 files with isolated PostgreSQL/Redis (the inherited Worker stalled-job timeout did not reproduce); the two touched integration files passed 23/23 when run alone; Web tests passed 28/28; production build passed with `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410` (4/4 tasks; cached build replayed, then a forced `--force` rerun passed 4/4); changed-file `biome check` passed; `corepack pnpm lint` retains the pre-existing 62 errors / 200 warnings / 60 infos baseline with no diagnostics added in touched files. No unresolved failure.
