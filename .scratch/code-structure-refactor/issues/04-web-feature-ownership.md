# 04: Group Web features and centralize their request and cache ownership

**What to build:** Existing login, ticket, and overview journeys continue to work while each Web feature owns its requests, queries, cache policy, interaction schemas, and business views, and shared HTTP decoding, UI primitives, and workspace navigation retain clear independent ownership.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

**Source:** [Code Structure Refactor Spec](../spec.md)'s Web organization and Testing Decisions; User Stories 1, 4–5, 15–18, 21–28. Read the MVP product specification, engineering rules, architecture, glossary, ADRs, DESIGN.md, and the Spec prototype map with its linked pages/shared assets. Overview has no dedicated prototype; preserve its delivered behavior and approved shared desk vocabulary.

**Required reading:** [MVP product specification](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [glossary](../../../GLOSSARY.md), [response-contract ADR](../../../docs/adr/0001-unified-api-response-contract.md), and [CASL ADR](../../../docs/adr/0002-api-local-casl-authorization.md).

**Design context:** [DESIGN.md](../../../DESIGN.md), [prototype map](../../support-desk-mvp/spec.md#prototype-and-ticket-map), [shared styles](../../../prototypes/assets/app.css), [interaction script](../../../prototypes/assets/app.js), and [translations](../../../prototypes/assets/i18n.js).

**Mapped pages:** [login](../../../prototypes/login.html), [Customer creation](../../../prototypes/portal-ticket-new.html), [Customer list](../../../prototypes/portal-tickets.html), [staff list](../../../prototypes/desk-tickets.html), [Customer detail](../../../prototypes/portal-ticket-detail.html), and [staff detail](../../../prototypes/desk-ticket-detail.html). Overview has no dedicated prototype; preserve its delivered behavior and shared desk vocabulary.

- [ ] Separate reusable HTTP transport/response decoding/error types from authentication, ticket, and overview requests, preserving the existing Hono RPC transport, runtime schemas, credentials, cancellation signals, address selection, and request policies.
- [ ] Group all existing business requests, query definitions, interaction schemas, and business views under their owning features. Keep generic UI primitives and the workspace shell separate. Migrate every affected production/test consumer in this slice; do not leave required import cleanup to later tickets.
- [ ] Keep route URLs, page responsibilities, Server/Client component placement, request-scoped configuration, and type-only API dependency intact. Web never imports the database or API runtime.
- [ ] Give query keys and invalidation policy a feature-owned interface. Replace duplicated caller-side policy and positional slicing with named keys/prefixes or meaningful operations, preserving effective cache identity and exactly which data existing mutations refresh.
- [ ] Preserve user/query-parameter isolation, polling, retry behavior, mutation semantics, and account cleanup with outstanding reads. Do not add optimistic updates, a global state store, or a new generic request framework.
- [ ] Move views without redesigning them or prematurely splitting their internal state machines; detailed Ticket detail/list decomposition follows in separate complete slices. Preserve component identity and local form ownership throughout the move.
- [ ] Verify login/logout/default landing and explicit URLs, account switching, creation, list/detail reads, overview, representative mutations/cache refresh, and both deployment modes through existing Web/HTTP/browser seams. Reuse existing decoder and query-key tests; add only missing behavior coverage.
- [ ] Verify independent Public Reply/Internal Note drafts survive polling, query refresh, and locale switching. Preserve login form values, locale preference, browser-local dates, AI insertion confirmation, pending feedback, and successful-submission draft reset behavior.
- [ ] Compare affected rendered page types with their mapped prototypes and DESIGN.md in English/Chinese at wide/narrow sizes, including shared navigation. Record observed differences without expanding scope to fix unrelated pre-existing behavior.
- [ ] Keep feature imports directed toward shared UI/infrastructure without cycles or deep cross-feature implementation dependencies. Remove obsolete production modules once their consumers migrate; add no dependencies or abstraction framework.
- [ ] Update architecture descriptions for delivered Web feature/data/form/i18n ownership and preserve product rules/ADRs. Run lint, typecheck, tests, production build, and relevant production browser journeys, documenting inherited failures and actual coverage.

## Comments

- 2026-11-06: Published from the user-approved six-ticket breakdown. Scope is ticket publication only; implementation has not started.
