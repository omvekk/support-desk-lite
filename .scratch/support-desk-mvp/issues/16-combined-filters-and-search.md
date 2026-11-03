# 16: Combined ticket filtering and search

**What to build:** Users narrow their authorized ticket lists with the approved additional filters and search by ticket number or subject, retaining stable pagination and role isolation. This enhancement does not block the basic P0 status-filtered list.

**Priority:** P1

**Blocked by:** [04: Role-scoped ticket lists and status filtering](04-scoped-ticket-lists.md).

**Status:** ready-for-agent

**Source:** [Final Spec](../spec.md) P1 combined-filter/search scope and the unchanged PRD list requirements, constrained by existing authorization and architecture.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** [Customer list](../../../prototypes/portal-tickets.html), [Admin list](../../../prototypes/desk-tickets.html), and [Agent list](../../../prototypes/desk-tickets.html?role=agent) define the list/control styling reference. Implement only the approved P1 search/filter additions, preserving existing layout and resource scope.

- [ ] Before implementing UI changes, inspect the linked prototype pages and shared resources. Compare the rendered result in a browser with those pages and DESIGN.md in both languages and relevant desktop/narrow layouts, including the applicable mapped states. Record and resolve differences against the scoped source authorities; tests passing alone do not demonstrate visual/interaction alignment.
- [ ] Extend the existing list interface with appropriate combinations of status, category, priority, and Admin-only Assignee filters, plus ticket-number/subject search. Keep ordinary update/activity ordering and pagination; do not add a search service, full-text platform, or generalized query builder.
- [ ] Put API request/response schemas in shared contracts and Web-only route/search/form interaction schemas in Web. Maintain typed Hono RPC, explicit validation/error schemas, request IDs, runtime response checks, and generated OpenAPI definitions for the additional query behavior.
- [ ] Apply all filters, search, counts, ordering, and pagination in Drizzle with the existing Customer/current-Agent/Admin resource scope. CASL remains declarative authorization, not an in-memory postfilter. Reject unauthorized filter actions without revealing other resources.
- [ ] Display and sort by the correct Customer or Support activity timestamp. Internal Notes/reassignment do not affect Customer activity; AI task phase changes do not affect either activity clock. Use straightforward queries/indexes rather than an independent read model.
- [ ] Render accessible filter/search controls within the approved list design, preserving applicable local input during errors and language switching. Use React Hook Form with the Zod resolver only if the combined form warrants it; TanStack Query caches server results by user and filter/page inputs.
- [ ] next-intl supplies common state, category, priority, filter, validation, empty/loading, and error labels; original ticket subjects stay unchanged. Native Intl handles displayed counts/times with browser-local hydration safety. Do not use locale to alter stored enum values or search authorization.
- [ ] Scoped filtered/search reads work in public read-only mode. Controls introduce no business write, enqueueing, provider call, or alternate endpoint bypass; any later mutation continues to use the shared restriction.
- [ ] Real PostgreSQL API tests cover combinations, pagination/count consistency, malformed queries, cross-Customer/Agent isolation, Admin-only filters, reassignment visibility, and role-specific ordering. Focused browser tests cover applied/cleared filters and bilingual feedback without repeating all SQL combinations.
- [ ] Run repository checks and required migration/dependency/image validation; fix introduced failures and report existing lint separately. Keep this P1 work optional for launch and do not expand into unconfirmed filtering dimensions.
