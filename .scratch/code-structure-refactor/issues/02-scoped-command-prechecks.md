# 02: Preserve ticket command behavior with lightweight resource prechecks

**What to build:** Authorized users can perform the existing Ticket writes with unchanged permissions, conflicts, and outcomes, while command preparation retrieves resource scope and lifecycle state without assembling detail-page events or AI data.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

**Source:** [Code Structure Refactor Spec](../spec.md), especially resource-reader ownership and transactional rechecks; User Stories 10–14 and 27. Read the MVP product specification, engineering rules, architecture, glossary, and both existing ADRs.

**Required reading:** [MVP product specification](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [glossary](../../../GLOSSARY.md), [response-contract ADR](../../../docs/adr/0001-unified-api-response-contract.md), and [CASL ADR](../../../docs/adr/0002-api-local-casl-authorization.md).

- [ ] Identify the command entrypoints currently calling the full Ticket detail reader and record their current authorization/error ordering before replacing those reads.
- [ ] Introduce a focused, role-scoped resource reader and migrate every applicable command caller in this slice. It exposes the Ticket identity, Customer, Assignee, and lifecycle information callers require without retrieving events, AI analysis, or presentation DTOs.
- [ ] Preserve complete role-specific responses from the full detail reader, including Customer/staff visibility, event filtering, and AI exposure. No public response schema changes are needed.
- [ ] Preserve Customer ownership and Agent current-assignment filtering, Admin action limits, missing/out-of-scope behavior, Closed rules, read-only checks, and observable ordering of failures. No new existence disclosure is introduced.
- [ ] Keep domain rules and database/transaction behavior in the corresponding business implementations. HTTP prechecks coordinate calls and response mapping; they do not replace row locks, transactional rereads, conditional writes, or CASL verification at execution.
- [ ] Verify applicable status/closure, Public Reply, Internal Note, field, assignment, and analysis-resubmission operations through existing HTTP/integration seams. Cover unauthorized and stale-assignment cases without building a duplicate permission framework.
- [ ] Use existing real isolated PostgreSQL integration to verify assignment revocation and concurrent writes. Review the focused reader's responsibilities directly instead of asserting brittle SQL text or call counts.
- [ ] Preserve existing HTTP paths, methods, operationIds, response/error contracts, and dependency choices. Add no database migration or generic repository/service abstraction.
- [ ] Update relevant architecture descriptions alongside the change. Run lint, typecheck, tests, and production build, recording actual integration execution and separating inherited failures from regressions.

## Comments

- 2026-11-06: Published from the user-approved six-ticket breakdown. Scope is ticket publication only; implementation has not started.
