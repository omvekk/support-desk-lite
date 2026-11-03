# 09: Manual category and priority confirmation

**What to build:** The current Assignee or Admin can update and explicitly confirm a ticket's category and priority under the complete lifecycle and reassignment rules. Each field's confirmation independently protects it from later AI updates, including when its submitted value was unchanged.

**Priority:** P0

**Blocked by:** [03: Customer ticket creation with Round Robin assignment](03-create-and-assign-ticket.md), [07: Complete ticket lifecycle and Customer closure](07-ticket-lifecycle.md), [08: Admin assignment and immediate access revocation](08-admin-assignment.md).

**Status:** ready-for-agent

**Source:** [Final Spec](../spec.md), Manual Confirmation glossary definition, confirmed AI field-protection rules, and lifecycle/assignment boundaries.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** [Staff category/priority controls](../../../prototypes/desk-ticket-detail.html), [Closed detail](../../../prototypes/desk-ticket-detail.html?state=closed), and [read-only detail](../../../prototypes/desk-ticket-detail.html?mode=readonly). Inspect manual-confirmation presentation; field protections remain the Spec's transactional business rule.

- [ ] Before implementing UI changes, inspect the linked prototype pages and shared resources. Compare the rendered result in a browser with those pages and DESIGN.md in both languages and relevant desktop/narrow layouts, including the applicable mapped states. Record and resolve differences against the scoped source authorities; tests passing alone do not demonstrate visual/interaction alignment.
- [ ] Support only the six fixed categories account, usage, technical, billing, feature, other and Low/Medium/High priority semantics, preserving confirmed API enum values and new-ticket defaults other/medium. Localized labels never become stored values.
- [ ] Add necessary independent per-field confirmation data and generate migrations. Explicit submission marks only submitted fields confirmed even when unchanged; omitted fields remain untouched. Do not add a way to return a confirmed field to automatic AI control.
- [ ] Provide typed field-update contracts and API operations, maintained OpenAPI definitions, normalized validation/errors/request IDs, and runtime response checks. Keep Web-only interaction schemas separate from shared API schemas.
- [ ] Current Assignee and Admin may update accessible non-Closed tickets; Customer may not. CASL expresses precise permission while transactional/conditional Drizzle writes recheck current Assignee, account status, and Closed state. An already-open page loses authority immediately after reassignment.
- [ ] Update field values and manual-confirmation flags atomically. Exclude confirmation flags and other internal data from Customer DTOs. Do not advance Customer activity for purely internal changes or AI phase changes; preserve established Support activity and list-order semantics.
- [ ] Render the approved staff category/priority controls, appropriate confirmation feedback, loading/error states, and Closed restrictions. Use React Hook Form with the Zod resolver where suitable; saved data belongs to TanStack Query, unsent local input remains in React/form state.
- [ ] Translate category/priority display labels and applicable errors/actions with next-intl, use the common state labels, and preserve original content. Language switching and data refresh must not discard local unsent fields or the two message drafts.
- [ ] Every field mutation reuses the shared business-write restriction. Public Demo can display authorized saved values but cannot update them or confirmation flags, enqueue work, or invoke AI, including by direct API request.
- [ ] Real PostgreSQL API tests cover unchanged-value confirmation, independent fields, omitted fields, invalid enums, role boundaries, Disabled users, Closed tickets, reassignment races, and read-only side-effect absence. Add focused browser field-update/error-retention coverage. Ticket 10 must additionally prove actual AI completion respects these flags atomically.
- [ ] Run repository checks and required migration/image validation, fixing introduced failures and reporting the existing lint baseline separately. Do not add a generic field-change audit system or new business categories.
