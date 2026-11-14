# 02: Preserve ticket command behavior with lightweight resource prechecks

**What to build:** Authorized users can perform the existing Ticket writes with unchanged permissions, conflicts, and outcomes, while command preparation retrieves resource scope and lifecycle state without assembling detail-page events or AI data.

**Blocked by:** None (can start immediately).

**Status:** resolved

**Source:** [Code Structure Refactor Spec](../spec.md), especially resource-reader ownership and transactional rechecks; User Stories 10–14 and 27. Read the MVP product specification, engineering rules, architecture, glossary, and both existing ADRs.

**Required reading:** [MVP product specification](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [glossary](../../../GLOSSARY.md), [response-contract ADR](../../../docs/adr/0001-unified-api-response-contract.md), and [CASL ADR](../../../docs/adr/0002-api-local-casl-authorization.md).

- [x] Identify the command entrypoints currently calling the full Ticket detail reader and record their current authorization/error ordering before replacing those reads.
- [x] Introduce a focused, role-scoped resource reader and migrate every applicable command caller in this slice. It exposes the Ticket identity, Customer, Assignee, and lifecycle information callers require without retrieving events, AI analysis, or presentation DTOs.
- [x] Preserve complete role-specific responses from the full detail reader, including Customer/staff visibility, event filtering, and AI exposure. No public response schema changes are needed.
- [x] Preserve Customer ownership and Agent current-assignment filtering, Admin action limits, missing/out-of-scope behavior, Closed rules, read-only checks, and observable ordering of failures. No new existence disclosure is introduced.
- [x] Keep domain rules and database/transaction behavior in the corresponding business implementations. HTTP prechecks coordinate calls and response mapping; they do not replace row locks, transactional rereads, conditional writes, or CASL verification at execution.
- [x] Verify applicable status/closure, Public Reply, Internal Note, field, assignment, and analysis-resubmission operations through existing HTTP/integration seams. Cover unauthorized and stale-assignment cases without building a duplicate permission framework.
- [x] Use existing real isolated PostgreSQL integration to verify assignment revocation and concurrent writes. Review the focused reader's responsibilities directly instead of asserting brittle SQL text or call counts.
- [x] Preserve existing HTTP paths, methods, operationIds, response/error contracts, and dependency choices. Add no database migration or generic repository/service abstraction.
- [x] Update relevant architecture descriptions alongside the change. Run lint, typecheck, tests, and production build, recording actual integration execution and separating inherited failures from regressions.

## Comments

- 2026-11-06: Published from the user-approved six-ticket breakdown. Scope is ticket publication only; implementation has not started.

## Completion comments

- 2026-11-06: Added `apps/api/src/tickets/read-ticket-resource.ts` with `readTicketResource()`, returning only `{id, customerId, assigneeId, status}`. Customer reads filter by `customerId`; Agent reads filter by the current `assigneeId`; Admin reads are unscoped. It queries the `ticket` row only, with no events, analysis, joins, or presentation DTO assembly. `ScopedTicketDetail.resource` now reuses the exported `TicketResource` type so the two readers cannot drift.
- Migrated the five HTTP command prechecks that previously called `readTicketDetail`: Public Reply, Internal Note, direct status change, close Resolved ticket, and analysis resubmission. Public Reply, Internal Note, direct status change, and close Resolved ticket keep their existing authorization/error ordering: not-found/out-of-scope → read-only → Closed/state conflict → CASL action check → business call. Analysis resubmission keeps its own separate legacy ordering instead: 404 not-found/out-of-scope → Closed 409 → CASL `resubmitAnalysis` 403 → read-only restriction, unchanged from before the refactor. The detail endpoint still uses the full reader and its role-specific response, event filtering, and AI exposure are unchanged.
- Field and assignment writes were reviewed but not migrated: they already perform their own transactional reread, CASL check, conditional write, and Closed check in `update-ticket-fields.ts` / `update-ticket-assignee.ts`, and never used the full detail reader for prechecks. Business implementations remain authoritative; HTTP prechecks do not replace row locks, transactional rereads, conditional writes, or CASL verification.
- Added `rechecks the current Agent assignment for direct status changes` in `apps/api/src/tickets/ticket-messages.integration.test.ts`: reassigning the ticket then calling `PATCH /status` as the former Agent returns 404 `NOT_FOUND`, with the status and status-change events unchanged. Existing assignment-revocation and concurrent-write cases for replies, notes, and assignment continue to cover the other migrated seams.
- Updated `docs/architecture.md` to describe the split between full detail reads and lightweight command prechecks, and that prechecks do not constitute write authorization.
- No HTTP path, method, operationId, response/error contract, dependency, schema, or migration change.
- Verification from the main worktree on merge commit `7e2afda` (ticket branch merged with integration tip `174318a` at `119c1da`): `corepack pnpm typecheck` passed 7/7 tasks; API suite passed 185/185 across 17 files with isolated PostgreSQL/Redis in serialized mode, including all integration suites; the inherited Worker stalled-job timeout did not reproduce; `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` passed 4/4 tasks; changed-file `biome check` passed. `corepack pnpm lint` retains the pre-existing 62 errors / 200 warnings / 60 infos baseline with no diagnostics added in touched files. No unresolved failure.
