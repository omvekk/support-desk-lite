# 03: Compose module-owned Hono business subrouters without contract changes

**What to build:** All existing business HTTP operations and the interactive API reference remain usable by the current Web client, while ticket, analysis, overview, and appropriate identity modules own their routes, OpenAPI contracts, and handlers and the main application only assembles them and shared HTTP behavior.

**Blocked by:** 01: Preserve analysis submission behavior through one shared implementation; 02: Preserve ticket command behavior with lightweight resource prechecks.

**Status:** ready-for-agent

**Source:** [Code Structure Refactor Spec](../spec.md)'s confirmed business-subrouter amendment and Testing Decisions; User Stories 1–5, 9, 11–14, 27, and 28. Read the engineering rules, architecture, MVP product specification, glossary, response-contract ADR, and CASL ADR, applying the refactor Spec's explicit override of the older centralized route-definition convention only.

**Required reading:** [MVP product specification](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [glossary](../../../GLOSSARY.md), [response-contract ADR](../../../docs/adr/0001-unified-api-response-contract.md), and [CASL ADR](../../../docs/adr/0002-api-local-casl-authorization.md).

- [ ] Capture the effective operation inventory and relevant HTTP/middleware baseline before moving routes. Use the completed shared analysis-submission implementation and lightweight command prechecks rather than reproducing their former handler logic.
- [ ] The main application owns initialization, global middleware, error handling, the OpenAPI/reference entrypoints, and explicit business-subrouter composition. Concrete business handlers, domain rules, and database operations are owned outside that assembly module.
- [ ] Ticket, analysis, and overview modules own their routes, contracts/metadata, handlers, and business implementations. Organize authentication, current identity, and infrastructure probes to fit their existing integrations; preserve the Better Auth allowlist and distinct protocol.
- [ ] Use the existing OpenAPIHono/createRoute/openapi integration and OpenAPI-aware route composition throughout the business router tree. Do not introduce a plain-Hono gap that loses child registrations, a second documentation system, or an extra modules container.
- [ ] Preserve every effective HTTP path, method, operationId, request/response schema, declared error, permission, transaction, and observable error ordering. Prefixes and parameters match existing URLs; each operation is registered exactly once with unchanged precedence.
- [ ] Child validators apply the existing validation hook, and composed middleware retains its ordering and effective scope. Preserve request IDs, credentialed CORS, error headers, runtime output validation, and the distinction between malformed JSON and schema errors.
- [ ] HTTP handlers validate/co-ordinate input, invoke business implementations, and assemble responses. Preserve execution-time authorization and transactions without introducing unnecessary controllers, services, repositories, factories, or DI.
- [ ] The root-generated OpenAPI contains the full unchanged semantic operation inventory with unique operationIds, valid component references, and correct prefixed paths/parameters. Existing document and interactive reference entrypoints remain available; do not rely on ordering-sensitive snapshots.
- [ ] Preserve inferred Hono request, parameter, and response types through child chains and root composition. The current type-only RPC entrypoint and actual Web consumers compile for ticket, analysis, overview, and identity operations without broad return-type erasure, casts, any, or suppressed checks. Global error handling does not replace explicit error contracts.
- [ ] Verify composed HTTP behavior through the root application: normal operations, unauthenticated/Disabled User, cross-resource, read-only, invalid-input, unexpected-error, CORS/preflight, public probes, unmatched paths, documentation/reference, and the auth allowlist. Reuse and extend existing tests only where needed; do not mandate a unit test per router file.
- [ ] In the same slice, update the engineering rules and architecture to replace centralized business-handler definitions with module-owned subrouters and document OpenAPI/RPC/middleware/hook responsibilities. Correct relevant stale implementation-status statements. Preserve ADRs and product business rules.
- [ ] Run lint, typecheck, tests with relevant real isolated integrations, and production build. Record introduced versus inherited failures and executed/skipped/cached checks; document synchronization is required for completion. If this is the final outstanding refactor slice, also run the complete production browser regression set before declaring the refactor complete.

## Comments

- 2026-11-06: Published from the user-approved six-ticket breakdown. Scope is ticket publication only; implementation has not started.
