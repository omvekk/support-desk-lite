# 07: Complete ticket lifecycle and Customer closure

**What to build:** Support staff perform the permitted handling actions, including public-reply-and-wait and public-reply-and-resolve, while the owning Customer can reopen by replying or confirm resolution to close. Every interface reflects the same durable, authorized state history.

**Priority:** P0

**Blocked by:** [06: Internal Notes and independent message drafts](06-internal-notes-and-drafts.md).

**Status:** ready-for-agent

**Source:** [Final Spec](../spec.md), its complete state-transition table, Closed constraints, minimal events, and fixed bilingual state-label table.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** [Staff state actions](../../../prototypes/desk-ticket-detail.html), [Customer resolution confirmation](../../../prototypes/portal-ticket-detail.html), [Closed staff state](../../../prototypes/desk-ticket-detail.html?state=closed), and [Closed Customer state](../../../prototypes/portal-ticket-detail.html?state=closed). State eligibility and transactions follow the Spec even where the prototype uses simulated data.

- [ ] Before implementing UI changes, inspect the linked prototype pages and shared resources. Compare the rendered result in a browser with those pages and DESIGN.md in both languages and relevant desktop/narrow layouts, including the applicable mapped states. Record and resolve differences against the scoped source authorities; tests passing alone do not demonstrate visual/interaction alignment.
- [ ] Implement explicit API business operations, shared request/response schemas, typed Hono RPC, and corresponding OpenAPI success/error definitions. Preserve apiValidator, runtime response validation, request IDs, and established 401/404/403/409 semantics. Do not add a workflow engine.
- [ ] Permit support transitions exactly as specified: Open to In Progress, Waiting Customer, or Resolved; In Progress to Waiting Customer or Resolved; Waiting Customer to In Progress or Resolved; Resolved to In Progress; no transitions out of Closed and no return to Open.
- [ ] Entering Waiting Customer or Resolved requires a new Public Reply in the same transaction. An Internal Note cannot satisfy that requirement. Starting work or reopening to In Progress requires no message. Preserve ordinary-reply behavior from Ticket 05.
- [ ] Only the owning Customer can confirm a Resolved ticket as Closed. Admin cannot bypass this rule. Preserve Customer reply transitions from Waiting Customer or Resolved to In Progress; other allowed Customer replies do not change state.
- [ ] CASL defines precise business actions with no manage all. Drizzle conditional updates/transactions recheck state, identity, and current Assignee at execution; message, state, and corresponding Ticket Events commit or fail together. Reject stale/concurrent conflicting operations without partial writes.
- [ ] Closed is terminal and read-only: reject messages, notes, status/field/Assignee changes, and manual AI resubmission as those capabilities land. Later AI result persistence must retain analysis records while refusing official-field updates after closure. Keep restrictions reusable across later slices.
- [ ] Persist only confirmed minimal events with raw state values. Customer sees creation/state events for their own ticket, not internal assignment details; current Assignee/Admin see authorized internal events. Visible state changes update Customer and Support activity consistently with their displayed ordering.
- [ ] Render approved role/state-specific actions and confirmations with next-intl. Reuse the same Open/待处理, In Progress/进行中, Waiting Customer/待客户回复, Resolved/已解决, and Closed/已关闭 resources in controls, badges, filters, and event history; retain the Resolved versus Closed distinction and original message content.
- [ ] Keep unsent Public Reply and Internal Note drafts independent and intact on failed actions, language switching, and query refresh. TanStack Query manages saved state; local React/form state manages drafts. Reuse the uniform read-only write restriction and explain disabled Demo/Closed actions without relying on UI for enforcement.
- [ ] Exercise every allowed and forbidden role/state transition through Vitest API integration tests with real PostgreSQL, including atomic rollback and controlled concurrent operations. Playwright covers one key support-resolution/Customer-closure path and draft-safe bilingual feedback, not a duplicate complete matrix. Run repository checks and required migration/image validation; report existing lint separately.
