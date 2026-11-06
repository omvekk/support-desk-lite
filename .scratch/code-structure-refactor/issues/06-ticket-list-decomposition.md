# 06: Decompose Ticket lists while preserving filtering and navigation

**What to build:** Customers and support users can scan, filter, search, reset, paginate, and open the same authorized Tickets as before, while list controls, results, pagination, and query interaction have focused implementations within the ticket feature.

**Blocked by:** 04: Group Web features and centralize their request and cache ownership.

**Status:** ready-for-agent

**Source:** [Code Structure Refactor Spec](../spec.md)'s list and Testing Decisions; User Stories 11–12, 15, 17–18, 20–22, and 24–27. Read the MVP product specification, engineering rules, architecture, glossary, ADRs, DESIGN.md, and mapped Customer/staff list prototypes with their shared styles/scripts and empty/read-only/narrow states.

**Required reading:** [MVP product specification](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [glossary](../../../GLOSSARY.md), [response-contract ADR](../../../docs/adr/0001-unified-api-response-contract.md), and [CASL ADR](../../../docs/adr/0002-api-local-casl-authorization.md).

**Design context:** [DESIGN.md](../../../DESIGN.md), [prototype map](../../support-desk-mvp/spec.md#prototype-and-ticket-map), [shared styles](../../../prototypes/assets/app.css), [interaction script](../../../prototypes/assets/app.js), and [translations](../../../prototypes/assets/i18n.js).

**Mapped pages:** [Customer list](../../../prototypes/portal-tickets.html) and [staff list](../../../prototypes/desk-tickets.html); use the prototype map for the corresponding empty, read-only, and narrow states.

- [ ] Separate controls, result/table presentation, pagination, and meaningful query-interaction behavior. Keep feature ownership established by Ticket 04 and avoid forwarding-only wrappers or a replacement oversized controller hook.
- [ ] Preserve role-specific columns, available filters, resource scope, ticket links/direct navigation, status counts, ordering, and page size. Do not change backend filtering or introduce client-side authorization.
- [ ] Preserve applied versus editing filter state, search timing, normalization, combined filters, reset behavior, and pagination transitions. Retain the existing count/result snapshot behavior across reads and failures.
- [ ] Use feature-owned requests, query keys, and cache policy. Preserve user/parameter isolation, cancellation, loading, empty state, retry feedback, pending controls, and data refresh following relevant mutations.
- [ ] Preserve Customer Portal/Support Desk differences while sharing meaningful behavior within the ticket feature. Keep overview and workspace navigation working without pulling unrelated implementation into list components.
- [ ] Retain stable translated status/category/priority labels, local dates/count formatting, locale preference, and account-transition cleanup. Language switching does not change saved business values or unintentionally reset interaction state.
- [ ] Reuse existing list, column, filter-layout, reset, locale, and request-feedback tests. Verify production browser journeys covering Customer, Agent, and Admin lists, combined filters/search, reset, pagination, retry/failure, and Ticket navigation without repeating the server permission matrix.
- [ ] Compare English/Chinese wide/narrow lists with their approved prototypes and DESIGN.md, including keyboard use, long values, empty results, status counts, table overflow, and request progress feedback. Record unrelated pre-existing issues separately.
- [ ] Update relevant architecture descriptions and remove superseded list implementations after consumers migrate. Add no schema, dependency, generic UI framework, or new product behavior.
- [ ] Run lint, typecheck, tests, production build, and relevant browser journeys. If this is the final outstanding refactor slice, run the complete production browser regression set before declaring the refactor complete. Record inherited failures and actual executed coverage; no per-file unit-test mandate is introduced.

## Comments

- 2026-11-06: Published from the user-approved six-ticket breakdown. Scope is ticket publication only; implementation has not started.
