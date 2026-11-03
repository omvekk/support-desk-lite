# 02: Demo identity, account status, and role-aware entry

**What to build:** Visitors sign in as preset Customer, Agent, or Admin accounts and reach the appropriate portal or desk entry. Disabled users cannot sign in or use existing sessions for protected business access. The API exposes a typed current-user contract and its documentation without exposing account-management capabilities.

**Priority:** P0

**Blocked by:** [01: Bilingual login and initial next-intl acceptance](01-bilingual-login.md).

**Status:** ready-for-agent

**Source:** [Final Spec](../spec.md), the API response and CASL ADRs, the domain glossary, confirmed architecture, and approved design/prototypes.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** [Login/account selection](../../../prototypes/login.html), [Customer navigation/list shell](../../../prototypes/portal-tickets.html), [Admin desk shell](../../../prototypes/desk-tickets.html), and [Agent desk shell](../../../prototypes/desk-tickets.html?role=agent). Do not add a Team Management page.

- [ ] Before implementing UI changes, inspect the linked prototype pages and shared resources. Compare the rendered result in a browser with those pages and DESIGN.md in both languages and relevant desktop/narrow layouts, including the applicable mapped states. Record and resolve differences against the scoped source authorities; tests passing alone do not demonstrate visual/interaction alignment.
- [ ] Extend Better Auth user configuration and database schema for exactly one fixed Customer, Agent, or Admin role and preset Active/Disabled status. These values are server-controlled; clients cannot assign or change them. Generate migrations and apply them only against an explicitly configured target.
- [ ] Provide idempotent product Seed for one publicly displayed Customer, a second nonpublic Customer, one Admin, and two Agents. Do not duplicate accounts or clear existing data. Do not expose the second Customer's credentials in the login page, public responses, or demo information.
- [ ] Add current-user shared Zod schemas and inferred types, and consume them through typed Hono RPC. Protected access uses the authenticated server identity, never browser-supplied roles. Web and browser modules never access the database directly.
- [ ] Enforce Disabled status at login and on protected requests using existing sessions. Verify status changes cannot be bypassed through stale session/user data. Provide role-appropriate portal/desk navigation; frontend guards remain navigation aids rather than authorization.
- [ ] Introduce only @casl/ability, preferring a compatible stable v7 release. Centrally define typed business Actions, Subjects, and resource conditions inside the API and extend them as features land. Do not grant manage all or add a role-management backend, CASL React bindings, a CASL-Drizzle adapter, a shared permission package, or a Policy Engine.
- [ ] CASL evaluates declarative permissions; Drizzle owns explicit query scopes and transactional/conditional writes. Resource-instance checks, SQL scopes, and role-appropriate DTOs must agree. Ticket 03 adds the first ticket-resource rules rather than treating a role check as resource authorization.
- [ ] Adopt @hono/zod-openapi with Scalar. Shared Zod request/response schemas belong in packages/contracts; OpenAPI business route definitions belong in apps/api. Keep Hono runtime dependencies out of contracts and preserve the typed RPC export/client boundary.
- [ ] Retain and adapt apiValidator as the common validation entrypoint. Preserve INVALID_JSON, VALIDATION_ERROR, normalized field issues, HTTP semantics, request IDs, the established response envelope, and response runtime validation. Explicitly declare applicable error response schemas; global handlers are not automatic per-route documentation or RPC error types. Better Auth retains its own protocol.
- [ ] Document the current-user interface and make the generated specification available to Scalar. Every subsequent business ticket maintains its applicable request, success, and error definitions rather than postponing core OpenAPI work until Ticket 17.
- [ ] Keep registration and unrelated credential/account mutation endpoints unavailable. Retain necessary login rate limiting and basic access protection without adding a product quota system. Public read-only mode still permits normal login, logout, and authenticated reads.
- [ ] Localize role-entry UI and error/validation feedback with next-intl, mapping stable API errors on the client. Clear former-account business query cache and prevent late requests from restoring it when logging out or switching accounts; retain the language cookie. TanStack Query manages client server-data only, not a second authentication store.
- [ ] Use Vitest with real test PostgreSQL for seeded identity/status and API enforcement, including session reuse after disabling. Add focused browser coverage for displayed-account switching and role navigation; verify actual server rejection independently of hidden UI controls. Run repository checks, fix introduced failures, and validate dependencies, migrations, and affected images as required by repository rules.
