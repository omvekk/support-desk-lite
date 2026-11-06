# 01: Preserve analysis submission behavior through one shared implementation

**What to build:** A Customer can create a Ticket and authorized staff can resubmit failed analysis with the same outcomes as today, while both entrypoints use one analysis-owned enqueue/failure implementation instead of maintaining duplicate reliability logic in HTTP handlers.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

**Source:** [Code Structure Refactor Spec](../spec.md), especially analysis submission ownership, queue reliability boundaries, and Testing Decisions; User Stories 6–9, 14, and 27. Read the MVP product specification, engineering rules, architecture, glossary, response-contract ADR, and CASL ADR. This ticket includes its own implementation, regression evidence, and relevant documentation.

**Required reading:** [MVP product specification](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [glossary](../../../GLOSSARY.md), [response-contract ADR](../../../docs/adr/0001-unified-api-response-contract.md), and [CASL ADR](../../../docs/adr/0002-api-local-casl-authorization.md).

- [ ] Re-establish the applicable lint/test baseline before changing behavior. Preserve public operation paths, methods, operationIds, request/response contracts, HTTP statuses, and error ordering.
- [ ] Ticket creation and manual resubmission both delegate enqueue and detected enqueue-failure persistence to one analysis-owned implementation accepting committed identifiers and the required existing dependencies. Remove their duplicated persistence logic without adding a generic service, repository, factory, DI framework, or scheduler.
- [ ] Preserve caller-specific results: a committed Ticket remains available after enqueue failure, and resubmission returns the existing submission representation, including its detected failed state where applicable. Preserve behavior when failure persistence itself is unavailable.
- [ ] Submit only after commit, preserve job/submission identifiers and pending-only failure updates, and do not overwrite completed, processing, or superseded outcomes through an obsolete callback.
- [ ] Preserve authorization, Closed handling, duplicate-submission rejection, and public read-only rejection before any queue submission. Retain transactional rechecks at execution time.
- [ ] Keep queue names, payloads, retry/backoff, retention, Worker concurrency, provider configuration, timeout, and accepted database/queue atomicity gaps unchanged. Add no real AI call, fallback, outbox, scanner, or stronger delivery guarantee.
- [ ] Verify both callers through the existing HTTP/application seam, extending coverage only where missing. Run real isolated PostgreSQL/Redis/Worker integration for relevant submission/failure/duplicate cases with deterministic external AI substitutes; skipped suites do not demonstrate preservation.
- [ ] Update the relevant architecture description of analysis ownership without rewriting historical records or changing product rules and ADRs. Leave unrelated routing and Web organization to their own slices.
- [ ] Run lint, typecheck, tests, and production build; fix introduced regressions and record inherited failures separately. Record actual executed integration coverage, cache use, and any unresolved failure. No per-extracted-file unit test is required.

## Comments

- 2026-11-06: Published from the user-approved six-ticket breakdown. Scope is ticket publication only; implementation has not started.
