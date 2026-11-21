# 07: Complete ticket lifecycle and Customer closure

**What to build:** Support staff perform the permitted handling actions, including public-reply-and-wait and public-reply-and-resolve, while the owning Customer can reopen by replying or confirm resolution to close. Every interface reflects the same durable, authorized state history.

**Priority:** P0

**Blocked by:** [06: Internal Notes and independent message drafts](06-internal-notes-and-drafts.md).

**Status:** resolved

**Source:** [Final Spec](../spec.md), its complete state-transition table, Closed constraints, minimal events, and fixed bilingual state-label table.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** Use [staff detail](../../../prototypes/desk-ticket-detail.html) and [Customer detail](../../../prototypes/portal-ticket-detail.html) for the staff status control and Customer confirmation layout. Verify state eligibility, closure, and transactions in the application test environment.

- [x] Before implementing UI changes, inspect the linked prototype pages and shared resources. Compare the rendered result in a browser with those pages and DESIGN.md in both languages and relevant desktop/narrow layouts, including the applicable mapped states. Record and resolve differences against the scoped source authorities; tests passing alone do not demonstrate visual/interaction alignment.
- [x] Implement explicit API business operations, shared request/response schemas, typed Hono RPC, and corresponding OpenAPI success/error definitions. Preserve apiValidator, runtime response validation, request IDs, and established 401/404/403/409 semantics. Do not add a workflow engine.
- [x] Permit support transitions exactly as specified: Open to In Progress, Waiting Customer, or Resolved; In Progress to Waiting Customer or Resolved; Waiting Customer to In Progress or Resolved; Resolved to In Progress; no transitions out of Closed and no return to Open.
- [x] Entering Waiting Customer or Resolved requires a new Public Reply in the same transaction. An Internal Note cannot satisfy that requirement. Starting work or reopening to In Progress requires no message. Preserve ordinary-reply behavior from Ticket 05.
- [x] Only the owning Customer can confirm a Resolved ticket as Closed. Admin cannot bypass this rule. Preserve Customer reply transitions from Waiting Customer or Resolved to In Progress; other allowed Customer replies do not change state.
- [x] CASL defines precise business actions with no manage all. Drizzle conditional updates/transactions recheck state, identity, and current Assignee at execution; message, state, and corresponding Ticket Events commit or fail together. Reject stale/concurrent conflicting operations without partial writes.
- [x] Closed is terminal and read-only: reject messages, notes, status/field/Assignee changes, and manual AI resubmission as those capabilities land. Later AI result persistence must retain analysis records while refusing official-field updates after closure. Keep restrictions reusable across later slices.
- [x] Persist only confirmed minimal events with raw state values. Customer sees creation/state events for their own ticket, not internal assignment details; current Assignee/Admin see authorized internal events. Visible state changes update Customer and Support activity consistently with their displayed ordering.
- [x] Render approved role/state-specific actions and confirmations with next-intl. Reuse the same Open/待处理, In Progress/进行中, Waiting Customer/待客户回复, Resolved/已解决, and Closed/已关闭 resources in controls, badges, filters, and event history; retain the Resolved versus Closed distinction and original message content.
- [x] Keep unsent Public Reply and Internal Note drafts independent and intact on failed actions, language switching, and query refresh. TanStack Query manages saved state; local React/form state manages drafts. Reuse the uniform read-only write restriction and explain disabled Demo/Closed actions without relying on UI for enforcement.
- [x] Exercise every allowed and forbidden role/state transition through Vitest API integration tests with real PostgreSQL, including atomic rollback and controlled concurrent operations. Playwright covers one key support-resolution/Customer-closure path and draft-safe bilingual feedback, not a duplicate complete matrix. Run repository checks and required migration/image validation; report existing lint separately.

## Completion comments

- Added strict shared schemas and typed Hono RPC operations for Staff reply intents, direct In Progress actions, and Customer closure. The Staff intent field is rejected for Customer requests. OpenAPI documents success and validation/auth/scope/state/conflict/server errors; handlers preserve request IDs and runtime response validation.
- Added execution-time CASL checks and scoped, state-conditional transactions. Public Reply, optional state change, raw-value state event, and both activity clocks commit together. Start/Reopen to In Progress needs no message. Only the owning Customer can close Resolved; Admin cannot close. Closed and stale/concurrent writes are rejected without partial effects.
- Implemented the Staff status selector, reply-and-status menu, and Customer confirmation dialog in both locales. Waiting Customer/Resolved selection leaves saved status unchanged, switches to Public Reply, and focuses its textarea after it mounts; only the explicit send action carries intent. Closed and read-only views remain non-editable.
- Real PostgreSQL coverage in `ticket-messages.integration.test.ts` exercises allowed and forbidden role/state combinations, disabled and read-only users, raw events/activity clocks, failure rollback for all lifecycle writes, and controlled concurrent transitions/closure. The lifecycle file passes 30 tests.
- Production Playwright passed the Customer-to-Staff-to-Customer path: Customer creates/replies, Staff preserves independent drafts across a failed intent write and resolves with a new Public Reply, and the Customer confirms closure. The journey compares English/Chinese desktop/narrow views and checks the stable narrow layout. Staff detail/state-action and Customer resolved/closed prototype pages were rendered in-browser and compared with the implementation.
- `corepack pnpm typecheck`, `corepack pnpm test` (API 97, contracts 16, Web 18), `corepack pnpm build`, and production Playwright (1/1) passed. `corepack pnpm lint` still exits non-zero on the integration baseline (62 errors, 200 warnings, 60 infos); Biome JSON diff against the base commit found zero added or removed diagnostics, and changed files pass Biome.
- No database schema or deployment image changed, so migration generation and image builds were not needed. The isolated test Compose project was stopped with volumes removed. Build output, dependencies, Playwright results, and the dedicated temporary package store were removed before commit.
