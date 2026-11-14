# Support Desk Lite — MVP Spec

Status: Product scope, AI integration choices, the minimal CASL authorization approach, Scalar with `@hono/zod-openapi`, Vitest with Playwright and isolated test Compose services, TanStack Query, and React Hook Form with the Zod resolver are confirmed. Simplified Chinese and English UI support uses next-intl without locale routing, with unchanged App Router directories and URLs, browser-cookie preferences, and server-resolved initial language. AI analysis uses the OpenDesign Cloud account's Chat Completions API for DeepSeek V4.1 Flash, with server-side endpoint/model configuration, JSON Output plus application-side schema validation, and the existing timeout/retry boundary. Authorization uses single-role accounts, three fixed roles, and API-local declarative rules. The original 14 P0 and 3 P1 tickets are published; the confirmed login follow-up is tracked by Ticket 18, and request-action feedback follow-up by Ticket 19; implementation and remaining live-validation status are recorded in those tickets.

Baseline: [Initial PRD](../../docs/project.md), v0.3. This Spec records confirmed requirements and overrides conflicting baseline statements. Unchanged baseline requirements remain in scope only at the priorities defined here. Interview proposals not recorded as confirmed requirements are not requirements.

Required implementation context: read the assigned [published ticket](issues/), [AGENTS.md](../../AGENTS.md), [architecture](../../docs/architecture.md), [environment contract](../../docs/environment.md), [GLOSSARY.md](../../GLOSSARY.md), [API contract ADR](../../docs/adr/0001-unified-api-response-contract.md), and [CASL ADR](../../docs/adr/0002-api-local-casl-authorization.md). UI work additionally requires [DESIGN.md](../../DESIGN.md), the actual pages and shared resources in the [prototype map](#prototype-and-ticket-map), and browser comparison with those pages. A ticket summary or the [review index](../../prototypes/index.html) alone is not a page specification.

Authority is scoped: this Spec owns product behavior and scope; AGENTS.md, architecture, and ADRs own engineering boundaries; DESIGN.md owns visual and interaction details; linked HTML prototypes demonstrate the approved layouts and interactions. Prototype mocks, review parameters, and storage do not override production requirements. Report conflicts explicitly rather than silently redesigning the UI or changing business rules.

## Confirmed Scope

### Delivery goal

- Two to three days is an initial estimate, not a fixed launch deadline.
- Delivery requires a complete core workflow, correct permissions, reliable handling of key failure scenarios, and sound engineering quality.
- Extending the schedule does not authorize scope expansion or speculative infrastructure.

### P0 — Launch requirements

- Authentication and resource authorization.
- Complete ticket lifecycle.
- Public Reply and Internal Note, with visibility isolation.
- Independent page-session reply drafts, confirmed AI draft replacement, minimal persistent ticket events, role-appropriate activity times, and simple detail-page HTTP polling, within the boundaries below.
- Round Robin assignment and manual assignment by Admin.
- Asynchronous AI analysis, BullMQ automatic retries, final failure handling, and manual reanalysis.
- Ticket lists with basic status filtering.
- A basic OpenAPI specification for core APIs.
- Simplified Chinese (`zh-CN`) and English (`en`) UI for all P0 pages, without locale-prefixed URLs.
- Demo accounts, demo data, a public read-only deployment, and a working full-business deployment configuration for local or controlled use.

### P1 — Does not block launch

- Overview.
- Complex combined filters.
- Search experience improvements.
- Complete API documentation presentation.

### Demo accounts and shared data

- Seed one publicly displayed Customer, one Customer not displayed publicly, one Admin, and two Agents.
- The additional Customer and their tickets support resource isolation tests.
- Do not display that Customer's credentials on the login page or in public demo information.
- Public visitors share demo accounts and data; this is an accepted presentation model.
- The public deployment is read only for business data. Earlier assumptions about public ticket writes and the associated abuse, reset, and cost-control infrastructure are superseded.
- Seed is idempotent and does not clear existing business data. Prepopulate tickets covering different states, categories, priorities, assignments, conversations, and AI results, using fictional content.

## Functional Baseline

- One support organization, no multi-tenancy, public registration, or account management API.
- Keep the existing API-owned Better Auth approach; disable public registration on the server as well as in the UI. Next.js route guards do not authorize business operations.
- Customer pages: login, own ticket list with status filtering, creation, and detail. Support pages: ticket list with status filtering and detail. Overview is P1.
- Customer creation accepts a required subject and original description, without customer-selected category, priority, or assignee.
- Create the ticket, original Public message, and automatic assignment in one PostgreSQL transaction. Submit AI work after commit; AI failure must not roll back the ticket.
- Round Robin uses persistent PostgreSQL state and transactional row locking, fixed Agent order, Active Agents only, and an unassigned outcome when none are eligible. Concurrent creation must preserve assignment consistency.
- Keep the six fixed categories: `account`, `usage`, `technical`, `billing`, `feature`, `other`; priorities are Low, Medium, and High, with `medium` as the confirmed default API value.
- Provide paginated ticket and message retrieval with stable ordering, resource authorization, public replies, internal notes, explicit state operations, and Admin assignment operations.
- AI produces schema-validated category, priority, summary, and suggested reply. Staff may insert the suggestion into the editor and edit it; only explicit manual sending creates a Public Reply.
- Hono remains the sole business HTTP API, using `/api/v1`, shared contracts, request IDs, and the established response envelope. Better Auth endpoints retain their own protocol as documented in the architecture.
- Generate a basic OpenAPI specification for core business APIs with `@hono/zod-openapi`. Use Scalar for interactive API documentation and request debugging. A polished documentation UI remains P1.
- Full-business Docker Compose supports Web, API, Worker, PostgreSQL, and Redis. API and Worker may share an image with separate entrypoints. PostgreSQL and Redis are not publicly exposed; secrets remain server-side.
- Preserve baseline non-goals: no attachments, notifications, WebSocket, SLA, presence, workload-based assignment, RAG, autonomous AI replies, or generalized workflow/task infrastructure.

## Confirmed Login Flow and Default Landing

Confirmed on 2026-11-04; implementation is tracked by [Ticket 18](issues/18-login-navigation.md). This change uses the already delivered Overview from Ticket 15; it does not expand its summary or authorization scope. Login submission progress includes an inline spinner with localized text.

- After successful authentication and verification of the current Active identity, Agent and Admin go directly to `/desk/overview`; Customer goes to `/portal/tickets`.
- Demo account cards only fill the email and password. They never sign in, sign out, or switch an authenticated session. Signing in requires an explicit form submission; switching accounts starts with the existing workspace logout action.
- Lock the form and demo-account selection from submission through completed navigation, including session refresh and current-user verification. Prevent duplicate submissions and late clicks from changing the submitted identity or initiating another authentication operation. Calling `router.replace` alone is not evidence that navigation has completed.
- Show localized signing-in/redirecting feedback in place while processing. Do not render an intermediate “Continue to workspace” or “Sign out” panel, or show signing-out feedback during sign-in. Successful authentication requires no second click.
- On authentication or current-user verification failure, show a localized error and restore an actionable login state. Do not leave an unusable authenticated panel or fall back to a role derived from the selected demo card. Existing Disabled-account and API authorization rules remain authoritative.
- An existing valid session visiting `/login`, `/`, or `/app` goes directly to the same role-specific default. An absent or invalid session receives the login flow. Checking the session must not briefly enable account selection or show the removed two-button panel.
- Explicit authorized ticket-list/detail URLs remain their requested destinations; the default landing applies to entry routes, not every authenticated navigation. This change does not introduce a return-to parameter or deep-link restoration after reauthentication.
- Preserve account-scoped cache cancellation/clearing, language preference, API-owned authentication, and both deployment modes. Navigation uses the server-verified current identity, not form values or cached data from a previous account.
- Acceptance covers both staff roles and Customer, existing-session entry routes, authorized direct ticket navigation, failures, and rapid A-submit/B-click attempts with delayed authentication/current-user/navigation stages. Verify the resulting identity and resource scope, not just the URL. Compare bilingual wide/narrow login states with DESIGN.md and the mapped prototype.

## Confirmed Request-Action Progress Feedback

Confirmed on 2026-11-04; remaining UI follow-up is tracked by [Ticket 19](issues/19-request-action-feedback.md). This clarifies interaction feedback for existing requests and does not add endpoints or business behavior.

- For user-triggered actions that wait on an API request, prevent duplicate activation while that action is pending and show a visible localized progress state. Use a small inline spinner alongside concise action text for operations where the wait is perceptible; preserve accessible names and announce relevant status changes.
- Apply the feedback to business submissions and mutations, sign-out, retry/reload actions, and paginated reads where repeated activation could start redundant work or make navigation unclear. In confirmation dialogs, keep the action and its dismissal behavior consistent while the request is in flight.
- Preserve existing good feedback such as disabled controls, translated pending text, and the spinning detail refresh icon. Fill the concrete gaps recorded in Ticket 19; do not add a new loading framework or wrap every button in a generic abstraction.
- Do not add spinners to immediate local interactions such as opening a menu, changing locale, or selecting a list filter. Query cancellation, server authorization, mutation semantics, and polling intervals remain unchanged.

## Confirmed OpenAPI and Interactive Documentation Choices

- Use `@hono/zod-openapi` for OpenAPI generation and Scalar for interactive documentation and request debugging. Prefer the centralized route-contract approach because the project already uses Zod and business routes have not yet been implemented. Do not introduce `hono-openapi` alongside it.
- Define business route contracts with `OpenAPIHono`, `createRoute`, and `.openapi()`, including request schemas, response schemas, relevant status codes, and operation descriptions. Preserve route registration in `apps/api/src/app.ts` and Hono RPC type exports through `@repo/api/rpc`; Web continues to use the typed Hono client.
- Reuse the shared Zod schemas from `packages/contracts`; do not duplicate request or response shapes for documentation. Keep API-specific route declarations and OpenAPI metadata in `apps/api`, without adding Hono runtime dependencies to contracts.
- Adapt the existing validation wrapper to the route-contract approach and a shared validation hook. Preserve `INVALID_JSON`, `VALIDATION_ERROR`, normalized validation issues, HTTP semantics, the established success/error envelope, and request IDs. Retain response runtime validation; OpenAPI declarations and handler type checks do not replace it.
- Explicitly document the applicable error responses using shared error schemas. Global error handlers and middleware do not automatically supply every route's response documentation or RPC error types. Better Auth endpoints retain their own protocol.
- Scalar reads the generated OpenAPI document and does not change API authentication, authorization, or public read-only enforcement. The basic core API specification remains P0; polished documentation presentation remains P1.
- Select compatible stable package versions during separately authorized implementation. Verify route and RPC type inference, shared schemas, generated request/response documentation, validation error behavior, response helpers, and Scalar integration against the existing workspace. No dependency version or runtime compatibility is verified by this documentation decision.
- This confirms the technical approach; implementation and verification follow the assigned published ticket, not an automatic transition from documentation to coding.

## Confirmed Web Data and Form Choices

- Use TanStack Query (`@tanstack/react-query`) only for client-side server state: ticket queries, caching, detail polling, mutation status, and refresh after successful operations. It complements the existing Hono RPC transport rather than replacing it.
- Server Components handle server-rendered page structure and request-time initial reads where needed, accessing Hono through the server-side API address and the current request's authentication context. They do not access PostgreSQL directly, perform business authorization, or establish a second browser query cache. Server/client component placement remains driven by actual page needs.
- Hono RPC remains the typed HTTP transport, with shared response validation and error decoding. Client Components use the public API address and the established authentication credentials; all business operations continue through the Hono API.
- TanStack Query manages the browser's ongoing server-data lifecycle. Keep query data scoped to the authenticated user and relevant query parameters. On logout or account switching, clear the former user's business cache and prevent outstanding requests from restoring it into the new session.
- React local state holds transient UI state such as dialog visibility and message-type selection. Public Reply and Internal Note drafts remain independent, page-local form state, outside the server-data cache; polling and query refresh must not reset or overwrite them. Do not add draft persistence or cross-device synchronization.
- If a concrete cross-component client-state requirement needs a shared store, use Zustand (`zustand`). This is a conditional library choice, not a requirement to install it or create a store in advance. Keep component-local state local; do not duplicate TanStack Query server data, Better Auth session state, React Hook Form values, or next-intl locale state in Zustand. Preserve page-local draft boundaries and request/user isolation if a store is introduced; do not add persistence by default. Verify the selected version and React/Next.js compatibility during implementation.
- Refresh affected queries after successful mutations. Do not introduce complex optimistic updates in MVP.
- Use React Hook Form (`react-hook-form`) with the Zod resolver from `@hookform/resolvers/zod` for form values, validation, field errors, and submission state. Independent reply drafts may be held in separate local form states without duplicating values in TanStack Query.
- Reuse shared API schemas from `packages/contracts`; schemas used only for Web interaction remain in `apps/web`. Do not build a generic form generator or force simple button actions into form abstractions. Server-side validation remains authoritative.
- Select concrete compatible versions and verify Zod 4, React, Next.js, TanStack Query, React Hook Form, and resolver integration during separately authorized implementation. These choices do not authorize dependency installation or coding.

## Confirmed UI Internationalization Scope and Architecture

### Locales, routing, and preference

- Support only Simplified Chinese (`zh-CN`) and English (`en`) in MVP. Keep existing paths such as `/login`, `/portal/tickets`, and `/desk/tickets`; do not introduce `/zh`, `/en`, or other locale-prefixed pages.
- Allow client-side language switching without logging in again. Store an explicit language preference in a browser cookie, independently of the Better Auth account; switching Customer, Agent, or Admin accounts preserves the selected language.
- When no language preference is saved, select the initial language from the browser's `Accept-Language` preferences, matching supported Chinese or English preferences. Map a Chinese preference to `zh-CN`; default to `en` when no supported preference matches. A saved manual selection takes precedence over detection.
- Do not add a database user-language field, cross-device synchronization, or a language-preference API.

### Translation scope

- Translate all P0 pages in login, Customer Portal, and Support Desk, including navigation, headings, buttons, and display names for states, priorities, and categories.
- All five ticket states use the following confirmed display labels, managed in next-intl translation resources. These labels are settled and must not be independently renamed in individual components.

| English UI (`en`) | Simplified Chinese UI (`zh-CN`) |
| ----------------- | ------------------------------- |
| Open              | 待处理                          |
| In Progress       | 进行中                          |
| Waiting Customer  | 待客户回复                      |
| Resolved          | 已解决                          |
| Closed            | 已关闭                          |
- Reuse the same state-label translations in lists, details, filters, state-change records, and state-operation entry points. Chinese UI must not retain fixed English state names; switching language updates every displayed state label consistently.
- Resolve state labels through next-intl from stable state values rather than displaying raw API/database values. Switching UI language updates visible state labels consistently without changing ticket state, lifecycle rules, or original user-authored content. Domain names used in contracts and documentation retain their established meanings.
- Store original state values in historical state-change events, not localized display labels. Translate those values using the current UI locale when rendering event history, including events created under a different UI language. Database enums, API return values, and business logic remain unchanged.
- Resolved (`已解决`) still means support considers the issue solved and the Customer may reply or confirm resolution. Closed (`已关闭`) remains the terminal, read-only state reached by Customer confirmation. Preserve the existing transition and authorization rules for both states.
- Translate form labels, placeholders, validation errors, empty and loading states, operation feedback, confirmation dialogs, and Demo read-only notices.
- Map stable API error codes to localized user-readable messages in Web. Preserve API error contracts and do not depend on translating arbitrary backend message strings.
- Keep ticket subjects and descriptions, Public Replies, Internal Notes, and AI-generated content in their original language. Do not add automatic content translation.
- API enums, database values, and business rules remain independent of the selected UI language. Both languages share the confirmed `DESIGN.md` visual system; accommodate longer English text without redesigning the product.

### Date, time, and number display

- Format dates, times, numbers, and counts according to the selected UI locale: `zh-CN` for Simplified Chinese and `en` for English, using `en-US` formatting conventions where needed. Update display formatting when the UI language changes without changing the underlying instant, numeric value, or database representation.
- Use native `Intl.DateTimeFormat` and `Intl.NumberFormat`; do not add a date internationalization library.
- Store timestamps as UTC instants in PostgreSQL and return API timestamps as ISO 8601 UTC strings. Display those instants in the browser's local time zone; do not fix the UI to `Asia/Shanghai` or infer time zone from UI locale.
- Do not add a database user-time-zone field or an independent time-zone setting. Provide time-zone context where needed, such as ticket detail views.
- Server Components may run in a different time zone from the browser. Never use the server's default time zone as the user's time zone. Use hydration-safe rendering for browser-local time, isolating formatting in necessary Client Components where appropriate, so initial server and client rendering do not disagree. Exact rendering mechanics remain implementation details.

### Rendering and state boundaries

- Use next-intl without locale routing, supporting Next.js App Router, Server Components, Client Components, and Cache Components. Preserve the existing App Router directory structure, without `[locale]`, `[lng]`, or language-routing rewrites, including internal rewrites that hide locale segments from the browser.
- The server resolves the initial locale from the saved language cookie, with the previously confirmed `Accept-Language` fallback when absent, and initializes client-side translations consistently. Client-side switching keeps the URL unchanged and updates translated Server Components as well as Client Components.
- Correctly handle request-scoped cookies, `Accept-Language`, dynamic rendering, and cache boundaries. Do not indiscriminately read dynamic request data in the root layout or share request-specific language state across users. Verify the initial server output and client initialization agree within the selected implementation.
- Language switching must preserve unsubmitted form values and both independent message drafts. Translation updates must not reset form state or treat a language change as an account change.
- Use next-intl request configuration and its Client Provider rather than a custom internationalization framework. Do not enable locale routing or add an i18next integration alongside it. Exact package versions, rendering mechanics, and compatibility verification remain deferred to implementation; selecting the library does not establish that the acceptance gates already pass.

### Required next-intl implementation acceptance gates

1. Preserve the existing App Router page-directory structure.
2. Do not introduce `[locale]` or `[lng]` segments.
3. Do not use language-routing rewrites, including hidden internal locale rewrites.
4. Keep Cache Components enabled.
5. Use the saved language cookie to determine the server-rendered initial language, with the confirmed detection fallback when no preference is saved; do not first render the wrong language and switch after hydration.
6. Allow client-side language switching without changing the URL or requiring reauthentication.
7. Update translated Server Components correctly when the client switches language; updating only the Client Provider is insufficient.
8. Keep `<html lang>` correct for the initial language and synchronized after language switching. The root-layout request-data and cache-boundary implementation must be verified rather than assumed to be solved by a Provider inside the body.
9. Preserve unsubmitted form content and both independent Public Reply and Internal Note drafts across language switches. Avoid locale-based component remounts or form resets that discard those values.
10. Pass the production build and browser tests with the preceding constraints intact. Development-mode rendering or documentation examples alone do not prove implementation compatibility.

### Acceptance criteria

- Verify both locales across the P0 UI, unchanged URLs, initial `Accept-Language` selection, saved-preference precedence, and language persistence through page refreshes and account switching.
- Verify language switching without reauthentication or loss of unsubmitted forms, Public Reply drafts, or Internal Note drafts.
- Verify translated labels and errors do not alter stored values, authorization, lifecycle behavior, or original-language ticket and AI content. Check the shared layout with longer English text.
- Verify all five state-label pairs against the confirmed table across lists, details, filters, state-operation entry points, and state-change records, using the same next-intl resources. Language switching must not mutate underlying values or leave stale labels in the previous language. Verify historical events retain original state values and render in the current locale regardless of the language selected when created; Resolved and Closed keep their distinct meanings and transition rules.
- Verify server/client initial-language consistency and request-specific locale isolation with Cache Components enabled. Verify the next-intl implementation against all ten acceptance gates above; detailed implementation and runtime compatibility remain unverified in this documentation phase.
- Verify both locales format dates, times, numbers, and counts through native Intl APIs. UI language changes must preserve the same stored values and time instants while updating their presentation.
- Verify browser-local time display when server and browser time zones differ, without hydration mismatches or reliance on the server's default time zone. API timestamps remain ISO 8601 UTC strings, and relevant views provide time-zone context as needed.
- These are confirmed product and architecture requirements for the published tickets; installing dependencies or coding requires a separate implementation instruction.

## Confirmed Test Strategy and Environment

- Retain Vitest for business rules, schemas, CASL policies, API tests, and database and queue integration tests. Use actual PostgreSQL for transaction, locking, conditional-write, and concurrent-authorization behavior, and actual Redis with a BullMQ Worker for queue integration behavior.
- Use Playwright only for key user journeys, including login, Customer ticket creation, staff handling, Customer closure, and public read-only behavior. Do not duplicate the complete business-rule or permission matrix in browser tests; verify those primarily through Vitest API and integration tests.
- Use deterministic mocks for external AI calls in automated tests, covering success and relevant failure paths. Keep OpenDesign Cloud calls for the configured DeepSeek V4.1 Flash model in a separately invoked compatibility check; they are not required for every ordinary test run. Mocking the provider does not replace real database or queue integration coverage, and does not change the production AI implementation.
- Define an independent `compose.test.yaml` for test PostgreSQL and Redis during implementation. Isolate test connections, data, volumes, networks, and Compose resources from development and Demo environments; any published test ports must not collide with other environments. Test setup, migrations, fixtures, and cleanup must target only test resources.
- Wait for test-service readiness and provide explicit setup and teardown. Do not introduce Testcontainers in MVP. Keep the existing production/Demo Seed behavior unchanged; test fixture cleanup must not clear shared development or Demo data.
- Verify account-cache clearing, polling that preserves drafts, and form validation/error behavior at the appropriate test layer alongside the previously confirmed authorization, lifecycle, AI, and queue acceptance criteria.
- Exact test organization and compatible package versions remain implementation details within these confirmed boundaries. The published tickets specify when to create `compose.test.yaml` and test code; neither exists merely because its design is documented.

## Public Read-Only Demo and Full-Business Mode

- Maintain one business implementation. A server-side configuration determines whether business writes are allowed; the browser cannot override it.
- Full-business mode must support the real end-to-end workflow from ticket creation through Customer closure, with actual PostgreSQL persistence, Round Robin, BullMQ Worker, and AI integration.
- Public read-only mode permits login, logout, switching between displayed demo accounts, and authorized reads. Role switching uses normal authentication and does not permit arbitrary role modification.
- Public read-only mode rejects ticket creation, replies, internal notes, field or status changes, assignment changes, closure, and AI resubmission at the Hono API. Hide or disable corresponding UI actions and explain the read-only mode.
- Authentication session writes needed for login and logout remain allowed. Read-only mode must not inadvertently block those operations or allow unrelated credential/account mutations.
- Public read-only mode must not execute real AI calls, including through a Worker or previously queued jobs. Public deployment configuration must enforce this without replacing the AI implementation with mocks.
- Display seeded AI results through the normal authorized read APIs; no separate demo business architecture or mock AI workflow.
- Retain necessary login rate limiting and basic API access protection. Thresholds are implementation configuration, not a new product quota system.
- Do not implement public-demo ticket-write quotas, AI spending budgets, visitor sandboxes, automatic data resets, public reset endpoints, or additional recovery infrastructure. The earlier proposed Q15 reset command and Q16 write quotas are not required.

## API Authorization and Error Semantics

- Unauthenticated access to protected APIs: `401`.
- Authenticated access to a ticket outside the caller's resource scope: `404`, without revealing its existence.
- A caller who can access the ticket but lacks permission for the requested action: `403`.
- State or concurrency conflicts: `409`.
- Disabled users cannot access protected business APIs through existing sessions.
- Recheck authorization and business state at actual write execution, including the current assignee.
- Public read-only mode adds a uniform business-write restriction error using the established API error structure. Its stable error code and status are to be specified in API design; it does not replace authentication or resource isolation checks.
- Never permit an API response to disclose internal notes or AI-only information to Customers, in either deployment mode.

## Confirmed Lifecycle and Authorization

### Role model

- Each user has exactly one role: Customer, Agent, or Admin. A user cannot hold multiple roles simultaneously.
- Admin handles tickets using Admin permissions without also holding the Agent role. The existing restriction that only Active Agents may be assignees remains in force.
- These three roles and their permissions are fixed in code for MVP. Do not provide custom roles, permission configuration, or a role management UI/API.
- Switching demo roles continues to require normal authentication with a different preset account.
- Use the minimal CASL approach below to implement these fixed roles; this decision does not authorize implementation.

### Confirmed authorization implementation: minimal CASL

- Adopt CASL to demonstrate declarative authorization in a modern TypeScript full-stack project, alongside the complete business workflow. Introduce only `@casl/ability`, preferring a stable v7 release after compatibility verification against the existing workspace. No exact version or runtime compatibility has been verified in this documentation phase.
- Better Auth remains responsible for authentication, user roles, and account status. Each user retains exactly one fixed role; CASL does not introduce a separate role or account management system.
- Centrally define typed Actions, Subjects, and resource conditions inside the Hono API. Cover Customer, Agent, and Admin operation permissions, Customer ticket ownership, and the Agent's current assignment. Check concrete resource data when evaluating resource-specific conditions; a subject-type check alone does not authorize a particular ticket.
- Define precise business actions rather than granting broad `manage all` authority. Admin must respect the existing action boundaries, including the rule that only the owning Customer may confirm closure.
- Drizzle explicitly applies resource restrictions in list queries, pagination, and counts, and implements database conditional updates. Do not fetch all records and then filter them in memory to enforce authorization. Keep database predicates consistent with the CASL rules.
- Database conditional updates, transactions, and business logic continue to enforce current assignment, Closed-state restrictions, and concurrent-write correctness at execution time. CASL checks do not replace these guarantees or authorize writes based on stale resource data.
- Server-side queries and role-appropriate DTOs enforce Customer response isolation from Internal Notes and AI data. CASL field permissions do not replace response shaping or the existing event and activity-time visibility rules.
- The frontend may use API-returned allowed-operation information to control UI actions. Such information is advisory and may become stale; the Hono API remains the authoritative enforcement point and rechecks every operation. Shared response schemas, if needed, belong in `packages/contracts`; authorization rules remain in the API.
- Preserve existing API error semantics, Disabled-user enforcement, public read-only restrictions, lifecycle rules, assignment rules, and all business invariants. CASL changes the organization of authorization rules, not the established business behavior.
- Do not introduce `@casl/react`, a CASL-Drizzle adapter, a dynamic permission management backend, a shared authorization package, or a generic Policy Engine in MVP.
- This decision confirms the approach only; execute the corresponding published ticket only when separately assigned. See [ADR](../../docs/adr/0002-api-local-casl-authorization.md).

### Authorization implementation acceptance criteria

- Verify Customer cross-user isolation and Agent cross-Agent isolation through actual business APIs, including lists, counts, details, and related message, event, and AI endpoints.
- Verify reassignment revokes the former Agent's access and that stale or concurrent writes cannot bypass the current-assignee restriction.
- Verify role-specific action boundaries, including Admin's inability to confirm closure for a Customer and the prohibition on Agent reassignment.
- Verify CASL checks, Drizzle query scopes, conditional writes, and response DTOs enforce consistent permissions. Cover Customer exclusion of Internal Notes and AI information, Disabled users with existing sessions, Closed-ticket restrictions, and public read-only mode.
- Automated authorization tests must exercise server enforcement independently of frontend button visibility or API-returned allowed-operation information.

### State transitions

| Current state    | Agent / Admin transitions               | Customer actions                                                           |
| ---------------- | --------------------------------------- | -------------------------------------------------------------------------- |
| Open             | In Progress, Waiting Customer, Resolved | Reply without changing state                                               |
| In Progress      | Waiting Customer, Resolved              | Reply without changing state                                               |
| Waiting Customer | In Progress, Resolved                   | Reply transitions to In Progress                                           |
| Resolved         | In Progress                             | Reply transitions to In Progress; confirm resolution transitions to Closed |
| Closed           | None                                    | Read only                                                                  |
- Only the Customer who owns the ticket can confirm closure; Admin cannot bypass this rule.
- No transition back to Open is allowed.
- Agent access and actions are limited to tickets currently assigned to that Agent.
- Ordinary Public Reply and Internal Note do not change state, except for the specified Customer reply transitions.
- Entering Waiting Customer or Resolved requires a new Public Reply. Provide reply-and-wait and reply-and-resolve operations.
- Message creation and its associated state transition must commit or fail together.
- Starting work or reopening to In Progress does not require a message.
- Implement explicit business API rules, without a generic workflow engine.

### Closed tickets

- Closed is terminal and the ticket is read only for business operations.
- Reject new messages and notes, changes to category, priority, assignee or status, and manual AI reanalysis.
- AI runs submitted before closure may finish and save analysis records, but may not modify official ticket fields.

### Assignment and access

- Admin may handle unassigned tickets directly.
- Only Active Agents may be assigned; Admin and Customer cannot be assignees.
- Admin may unassign any ticket that is not Closed.
- Assignment changes preserve ticket state and do not advance the Round Robin pointer.
- Reassignment immediately revokes the previous Agent's access and write authority.
- Writes must recheck the current assignee at execution time so stale pages cannot authorize operations after reassignment.

### Account status

- Active / Disabled is preset account configuration in MVP; no account management UI or API.
- Disabled users cannot log in or access protected business APIs through existing sessions.
- Disabled Agents are excluded from automatic and manual assignment.
- Admin manually reassigns non-Closed tickets owned by Disabled Agents.
- No automatic transfer, presence tracking, or account lifecycle management system.

### Acceptance criteria

- Exercise every allowed transition and reject transitions outside the table for every role.
- Verify that only the owning Customer can close a Resolved ticket.
- Verify atomic message-and-state operations, including Customer replies that reopen tickets.
- Reject every prohibited mutation of a Closed ticket, including late AI field updates.
- Verify unassigned-ticket handling, valid assignees, unassignment, and preservation of state and Round Robin position.
- Reject stale Agent writes after reassignment and deny access to the former assignee.
- Reject login and protected API access for Disabled users and exclude Disabled Agents from assignment.

## Confirmed AI Analysis Behavior

- New tickets have category `other` and priority `medium`; neither field is initially manually confirmed.
- AI suggestions remain separate from official fields. AI may update only fields that have not been manually confirmed.
- Explicit staff submission confirms the submitted field even if its value is unchanged. Category and priority are protected independently; omitted fields are not confirmed by that submission.
- At result persistence, recheck manual confirmation and Closed status atomically with any official field updates.
- Do not offer a feature to return a manually confirmed field to automatic AI management.
- Analyze only the ticket subject and original problem description, excluding subsequent replies, internal notes, and other tickets.
- New messages do not trigger analysis. Only final failure on a non-Closed ticket permits manual resubmission by the current Assignee or Admin.
- Customer API responses exclude analysis records, suggested replies, internal errors, manual confirmation flags, and internal notes.
- The current Assignee and Admin may view the latest analysis and a brief sanitized failure reason.
- Do not expose raw model responses, provider error details, invocation configuration, or secrets through business APIs.
- Retain analysis records for troubleshooting, without an analysis history UI or query API.

### Confirmed AI content-language behavior

- UI locale and ticket content language are independent. Neither the Customer's nor the Agent's UI locale determines the language of generated AI content.
- Generate `suggestedReply` in the original Customer ticket's primary language by default. If the Customer explicitly requests a reply language in the original ticket subject or initial description, follow that request first. Preserve the existing input boundary: do not read subsequent replies or internal notes to determine language.
- Without an explicit reply-language request, determine the primary natural language from the initial description, using the subject as supporting context. Technical terms, code, and product names must not override the surrounding natural language when determining the primary language.
- Generate `summary` in the original ticket's primary language as a rule. An explicitly requested reply language applies to `suggestedReply`; it does not by itself change the summary language.
- Keep `category` and `priority` as the existing fixed enum values. Web i18n translates their display labels without changing stored values or the model's enum contract.
- Include language selection instructions in the existing structured-analysis prompt sent through OpenDesign Cloud. Preserve the same four output fields: `category`, `priority`, `summary`, and `suggestedReply`. Do not add language fields, a separate detection or translation call, automatic translation, or an additional AI workflow.
- Persist one set of generated content per analysis submission, not a separate version for each UI locale. Switching UI language must neither translate saved results nor trigger analysis or extra AI calls. Existing analysis records and authorized reanalysis after final failure remain governed by the confirmed retention and queue rules.
- Prioritize verification of Chinese, English, and common mixed Chinese/English tickets in MVP. Do not promise specialized adaptation for other languages. An explicit language request remains a prompt instruction, not a guarantee of dedicated support for every language.
- Staff must manually review and edit an AI suggestion in the reply composer before explicitly sending it. AI does not send replies; inserting a suggestion remains distinct from sending it and preserves the existing draft-replacement confirmation rules.
- These rules leave model-call timeout, BullMQ retry ownership, manual confirmation, closure restrictions, and AI visibility rules unchanged.

### Acceptance criteria

- AI can populate both unconfirmed defaults, but cannot overwrite a field explicitly submitted by staff, even when the submitted value matched its previous value.
- Confirming one field does not protect the other field from AI updates.
- Concurrent manual confirmation or closure prevents prohibited AI field updates.
- Verify that model inputs contain only the subject and original description.
- Reject manual resubmission for successful or unfinished analysis, Closed tickets, and callers without current access.
- Verify Customer response exclusion and staff error sanitization at API level.
- Verify original-language default replies and summaries with Chinese, English, and mixed-language examples, including technical terminology and explicit reply-language requests that differ from the original language. Keep the four-field schema and fixed enums unchanged.
- Verify changing Customer or Agent UI locale does not change AI inputs or stored analysis content, select a language-specific result variant, or submit another AI job.
- Verify language instructions are part of the existing prompt and do not introduce detection, translation, or model-based repair calls. Deterministic tests check prompt construction and application behavior; live OpenDesign Cloud compatibility checks assess DeepSeek V4.1 Flash language adherence on representative examples. Zod validation alone does not establish natural-language correctness.

## Confirmed AI Integration Choices

### Decided: model invocation library

- Use Vercel AI SDK Core (`ai`) with `generateText`, `Output.object`, and Zod for a ticket's one-shot structured analysis.
- Limit its use to category, priority, summary, and suggested reply generation. Do not introduce chat, Agents, or tool calling.
- Explicitly set `maxRetries: 0`; BullMQ remains responsible for automatic retries under the existing queue reliability boundary.
- Set a 30-second timeout for each model call. Preserve final failure handling and minimal result idempotency under the existing queue reliability boundary.
- Use the workspace-compatible Vercel AI SDK `ai` and a stable `@ai-sdk/openai-compatible` adapter. The current adapter version and workspace compatibility evidence are recorded in Ticket 13.

### Decided: provider and model

- Use the OpenDesign Cloud account's Chat Completions Base URL with the AI SDK OpenAI-compatible adapter. The user supplied `https://amr-link.open-design.ai/v1` and the exact account-supported model ID `deepseek-v4.1-flash` for DeepSeek V4.1 Flash.
- Read `OPENDESIGN_API_BASE_URL` and `OPENDESIGN_MODEL` from server-side configuration and require them to match the supplied account settings. Read `OPENDESIGN_API_KEY` only in the API Worker and explicit developer compatibility CLI; never expose, print, commit, or request it in chat.
- Use the adapter's standard Chat Completions request fields and JSON mode, with application-side Zod validation. Do not send unverified OpenDesign-specific reasoning parameters; provider acceptance and natural-language behavior require Ticket 13 live validation.
- The user authorized use of the OpenDesign account quota for three fictional live examples, only when the key is already configured locally. No request is sent by ordinary tests or by the explicit preflight mode.
- Integrate only this OpenDesign endpoint and DeepSeek V4.1 Flash model for MVP. Do not implement model routing, automatic fallback, or a generic provider framework.

### Decided: JSON Output and application-side validation

- Prefer `generateText` + `Output.object` + Zod to generate category, priority, problem summary, and suggested reply together in one model call.
- Explicitly request JSON output in the prompt and provide a necessary example of the required structure.
- Use Chat Completions JSON mode through the OpenAI-compatible adapter, followed by application-side Zod validation. Do not assume the provider enforces strict JSON Schema constraints.
- Treat blank or whitespace-only responses, JSON parsing errors, truncated output, and Zod validation errors as failure of that analysis attempt. Do not persist an invalid or partial result as completed.
- Automatic retries remain exclusively BullMQ's responsibility: `attempts: 2`, fixed backoff of 3000 ms, and SDK `maxRetries: 0`. Do not add model-based output repair loops or additional client retries.
- Verify `@ai-sdk/openai-compatible` with `Output.object` against real OpenDesign Cloud calls for these four business fields, including category/priority enums and the language cases above. The live provider compatibility record remains in Ticket 13.
- If adapter compatibility problems arise, prefer the minimum necessary adjustment while preserving the confirmed provider, model, validation, timeout, and retry boundaries; do not expand the architecture.
- Keep verification limited to this business output. Do not build a general model evaluation system, multiple-provider management, model routing, automatic fallback, or a generic provider framework.
- The published tickets carry the confirmed integration and verification requirements. Ticket 13 owns the explicit no-request preflight and separately invoked live provider check; neither ordinary tests nor public read-only deployment may make paid provider calls.

## Confirmed Prototype Interaction Boundaries

These requirements complete the core interaction and necessary data behavior of the MVP. They follow the confirmed [DESIGN.md](../../DESIGN.md) and do not expand the existing P0/P1 scope. `prototypes/index.html` is a review summary, not a business page.

### Prototype and ticket map

Open the actual HTML pages below before implementing their corresponding UI slices. Use [DESIGN.md](../../DESIGN.md) for visual/interaction rules, [shared CSS](../../prototypes/assets/app.css) for concrete styling reference, [interaction script](../../prototypes/assets/app.js) for demonstrated states, and [prototype translations](../../prototypes/assets/i18n.js) for bilingual review. Implement with the confirmed production libraries and APIs, not by copying the prototype DOM translation or mock persistence runtime.

| Product page         | Production route       | Approved HTML reference                                                                                                                                                                                                                                                                                                                             | Related tickets                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Login                | `/login`               | [Login](../../prototypes/login.html), [read-only notice](../../prototypes/login.html?mode=readonly)                                                                                                                                                                                                                                                 | [01](issues/01-bilingual-login.md), [02](issues/02-demo-identity-and-access.md), [14](issues/14-deployment-and-launch-acceptance.md), [18](issues/18-login-navigation.md)                                                                                                                                                                                                                                                                                                           |
| Customer ticket list | `/portal/tickets`      | [Customer list](../../prototypes/portal-tickets.html)                                                                                                                                                                                                                                                                                               | [02](issues/02-demo-identity-and-access.md), [04](issues/04-scoped-ticket-lists.md), [14](issues/14-deployment-and-launch-acceptance.md), [16](issues/16-combined-filters-and-search.md), [19](issues/19-request-action-feedback.md)                                                                                                                                                                                                                                                |
| Customer creation    | `/portal/tickets/new`  | [Create ticket](../../prototypes/portal-ticket-new.html), [read-only creation](../../prototypes/portal-ticket-new.html?mode=readonly)                                                                                                                                                                                                               | [03](issues/03-create-and-assign-ticket.md), [14](issues/14-deployment-and-launch-acceptance.md)                                                                                                                                                                                                                                                                                                                                                                                    |
| Customer detail      | `/portal/tickets/[id]` | [Customer detail](../../prototypes/portal-ticket-detail.html), [Closed](../../prototypes/portal-ticket-detail.html?state=closed), [read-only](../../prototypes/portal-ticket-detail.html?mode=readonly)                                                                                                                                             | [03](issues/03-create-and-assign-ticket.md), [05](issues/05-public-conversation.md), [07](issues/07-ticket-lifecycle.md), [14](issues/14-deployment-and-launch-acceptance.md), [19](issues/19-request-action-feedback.md)                                                                                                                                                                                                                                                           |
| Support Desk list    | `/desk/tickets`        | [Admin list](../../prototypes/desk-tickets.html), [Agent list](../../prototypes/desk-tickets.html?role=agent)                                                                                                                                                                                                                                       | [02](issues/02-demo-identity-and-access.md), [04](issues/04-scoped-ticket-lists.md), [08](issues/08-admin-assignment.md), [14](issues/14-deployment-and-launch-acceptance.md), [16](issues/16-combined-filters-and-search.md), [19](issues/19-request-action-feedback.md)                                                                                                                                                                                                           |
| Support Desk detail  | `/desk/tickets/[id]`   | [Staff detail and AI completed](../../prototypes/desk-ticket-detail.html), [AI pending](../../prototypes/desk-ticket-detail.html?ai=pending), [AI failed](../../prototypes/desk-ticket-detail.html?ai=failed), [Closed](../../prototypes/desk-ticket-detail.html?state=closed), [read-only](../../prototypes/desk-ticket-detail.html?mode=readonly) | [03](issues/03-create-and-assign-ticket.md), [05](issues/05-public-conversation.md), [06](issues/06-internal-notes-and-drafts.md), [07](issues/07-ticket-lifecycle.md), [08](issues/08-admin-assignment.md), [09](issues/09-manual-ticket-fields.md), [10](issues/10-asynchronous-ai-analysis.md), [11](issues/11-reviewed-ai-reply.md), [12](issues/12-manual-ai-resubmission.md), [14](issues/14-deployment-and-launch-acceptance.md), [19](issues/19-request-action-feedback.md) |
- [Ticket 13](issues/13-live-opendesign-validation.md) is a developer-only provider check and has no UI prototype. [Ticket 15](issues/15-overview.md) has no dedicated approved Overview HTML; existing desk pages supply visual vocabulary, not a completed Overview design. [Ticket 17](issues/17-scalar-documentation-polish.md) has no dedicated Scalar prototype. Do not invent missing approved pages or use the review index as one.
- [Ticket 16](issues/16-combined-filters-and-search.md) uses the existing list references for placement and styling. Controls visible in a prototype do not promote P1 filtering/search or Overview into P0.
- Review both languages, relevant wide/narrow layouts, and the mapped read-only, Closed, AI, and role scenarios. Prototype query parameters select review fixtures only; production identity, authorization, ticket state, AI state, and deployment mode come from their confirmed server-controlled sources. Prototype language selection remains separate from the production Cookie/Accept-Language rules below.
- UI acceptance requires comparing the rendered implementation with its linked prototype and DESIGN.md, including state labels, keyboard behavior, loading/error/empty/read-only feedback, and draft retention where applicable. A passing typecheck or screenshot of the review index alone is not evidence of matching the assigned page.

### Bilingual prototype handoff

- Follow the updated prototype and `DESIGN.md` for the top-right `中 / EN` language control, including its visible selected state, keyboard focus, and accurate `aria-pressed` state. Preserve the confirmed form and message drafts when switching language.
- The static HTML prototype's default Chinese language, localStorage preference, and `?lang=zh` / `?lang=en` overrides are design-review conveniences only. They do not replace the production next-intl behavior: language-cookie precedence, `Accept-Language` detection with English fallback, `zh-CN` / `en` locales, and client switching without changing the URL. Do not adopt the prototype's storage, query overrides, or custom DOM translation runtime as production requirements.
- Reuse the prototype's bilingual visual and interaction reference while retaining all ten next-intl acceptance gates, including server-rendered initial language, Server Component updates, correct `<html lang>`, Cache Components, and production/browser validation. User-authored content, AI content, and demo account names retain their original language. The five confirmed state-label pairs above already govern the formal implementation and need no separate mapping.

### Independent message drafts

- Public Reply and Internal Note have independent drafts in the current page session only.
- Switching message types preserves each draft and restores the selected type's content. Switching must never automatically transfer Internal Note content into Public Reply.
- Successful sending clears only the draft of the message type that was sent.
- Do not add server-side draft persistence or cross-device synchronization.

### Inserting an AI suggested reply

- AI suggested replies may be inserted only into Public Reply.
- An empty Public Reply draft accepts the suggestion directly. Replacing a nonempty Public Reply draft requires explicit confirmation.
- Canceling replacement preserves the existing draft. Insertion must never overwrite the Internal Note draft.
- Insertion does not send a message; explicit manual sending remains required.
- Do not add AI draft version management or draft history.

### Minimal persistent ticket events

- Record only ticket creation, automatic assignment and manual reassignment, and ticket state changes. Manual assignment changes include assigning or unassigning a ticket under the existing Admin rules.
- Persist events so they remain visible after a page refresh. Write each event in the same PostgreSQL transaction as its associated business operation, including message-and-state operations.
- Customer may view only customer-visible events: ticket creation and state changes. Assignment events and internal assignee changes must not be disclosed to Customer.
- Agent / Admin may view internal events, including assignment changes, only for tickets they are currently authorized to access. Event history grants no independent access to a ticket.
- A simple `TicketEvent` business entity is sufficient. Do not record complete field-change history, AI task execution history, or user browsing activity.
- Do not add a general audit system, Event Sourcing, an event bus, additional abstraction layers, or a separate history management page.

### Activity times and ordering

- Customer Portal's latest update time reflects only customer-visible information changes, including Public Reply and customer-visible state changes.
- Internal Note, internal reassignment, and AI analysis status changes must not advance the Customer-facing activity time.
- Support Desk may use an activity time that includes internal business activity.
- Each list must sort using the same activity time it displays to that role.
- Use necessary timestamp fields or simple queries; do not build complex event projections or a separate read model.

### Detail-page HTTP polling

- Periodically retrieve the latest messages, ticket state, and authorized AI analysis results using simple HTTP polling. Customer reads continue to exclude all AI analysis information.
- The default interval may be 15 seconds; a shorter interval is permitted while AI analysis is pending or processing.
- Refreshing saved data must never clear or overwrite either Public Reply or Internal Note drafts.
- Retain ordinary manual refresh capability.
- Use TanStack Query over the existing Hono RPC transport for client-side polling and refresh, within the confirmed Web data boundaries above. Millisecond-level real-time delivery is not required.
- Do not add WebSocket, SSE, Redis Pub/Sub, a dedicated real-time service, or other real-time communication infrastructure.

### Acceptance criteria

- Switch repeatedly between Public Reply and Internal Note and verify independent content restoration; sending either type clears only its own draft.
- Verify AI insertion into an empty Public Reply draft, confirmation before replacing a nonempty draft, cancellation preserving the original draft, and preservation of the Internal Note draft.
- Reload a ticket and verify persisted creation, assignment, and state events. Verify business changes and associated events commit or roll back together.
- Verify Customer event responses exclude assignment details and internal events, and that staff event retrieval respects current ticket access after reassignment.
- Verify Public Reply and visible state changes advance Customer activity time; Internal Note, internal reassignment, and AI status changes do not. Verify each list's displayed time and ordering agree.
- Verify automatic and manual data refresh show current authorized data without changing either unsent draft.

## Confirmed AI Queue Reliability Boundary

This section records the confirmed replacement for interview proposals Q12–Q14. Earlier proposals introducing additional task lifecycle or recovery infrastructure are explicitly withdrawn.

### Minimal responsibilities

- Use one AI analysis queue and its Worker. BullMQ owns queue execution, retry scheduling, locks, and stalled-job recovery.
- Use native `attempts: 2`, fixed backoff of 3000 ms, and Worker concurrency of 2, as specified by the baseline PRD. Do not add application retry loops or layered automatic model-client retries.
- Prefer native Worker crash and stalled recovery. Do not implement a competing recovery mechanism.
- PostgreSQL stores business analysis status (`pending`, `processing`, `completed`, `failed`) and results; it does not schedule tasks, maintain leases, or manage a second task execution state machine.
- Keep only minimal idempotency checks: identify the associated analysis submission, ignore superseded tasks, and prevent duplicate completion or failure callbacks from overwriting a successful result. Do not build a generic Run management subsystem.
- Final failure permits a new manual submission by an authorized Agent / Admin for a non-Closed ticket. Reject concurrent duplicate resubmissions using a conditional business update rather than a distributed lock.
- A detected enqueue failure must preserve the ticket and mark analysis failed when the database remains available. Automatic retries must not mark analysis failed before the queue reaches final failure.
- Preserve the confirmed prohibition on AI updates to official fields after closure and the baseline protection of manually confirmed fields.

### Explicitly excluded

- Outbox, task scanners, custom retry scheduling, application-managed distributed locks, complex Run management, and timeout recovery frameworks.
- The previously proposed five-minute submission expiry, manual recovery action for expired pending/processing records, and application recovery deadlines are withdrawn.
- The confirmed 30-second per-call timeout bounds a model request only; it does not introduce an application task deadline or a task recovery framework.
- No promise of exactly-once external AI calls or an absolute two-call maximum across Worker crashes. The two-attempt setting governs ordinary failure retries; native stalled recovery remains authoritative.

### Known MVP limitations

- PostgreSQL commit and Redis enqueue are not atomic. Process termination between them can leave a ticket without a queued analysis and with a pending business status.
- Redis task loss, or failure to persist final business state during a database outage or process termination, can leave business status inconsistent with queue state.
- No automatic reconciliation or end-user recovery framework is provided for those exceptional gaps; they require operator investigation and manual maintenance when encountered.
- Duplicate external model calls may occur after interruption, even though duplicate or obsolete results must not overwrite business data.

These limits do not justify additional launch infrastructure. Normal success, native retry, final failure and manual resubmission, native stalled recovery, and minimal result idempotency remain in scope for validation.

### References

- [BullMQ native failure retries](https://docs.bullmq.io/guide/retrying-failing-jobs)
- [BullMQ stalled jobs](https://docs.bullmq.io/guide/jobs/stalled)
- [BullMQ job IDs](https://docs.bullmq.io/guide/jobs/job-ids)

## Consolidated Launch Acceptance

The lifecycle, authorization, prototype interaction, AI, and queue checks above are launch requirements for full-business mode. Authorized event reads and detail-page refresh also apply to public read-only mode. In addition:

- Verify real Customer creation, concurrent Round Robin assignment, Agent replies and notes, Admin reassignment, AI analysis, and Customer closure in a local or controlled environment.
- Verify normal AI success, first failure followed by success, final failure after native retries, and authorized manual resubmission. Verify native stalled recovery and rejection of duplicate or superseded result updates.
- Verify OpenDesign Cloud Chat Completions integration for DeepSeek V4.1 Flash using the account's exact configured Base URL and `deepseek-v4.1-flash` model ID, standard JSON mode, and the four-field JSON Output + Zod contract. Verify the 30-second per-call timeout and that blank, malformed, truncated, or schema-invalid output fails the attempt without additional SDK retries.
- Verify Redis enqueue failure preserves the ticket and records analysis failure when PostgreSQL is available. Do not require reconciliation of the explicitly accepted exceptional failure gaps.
- Verify pagination, basic status filtering, and a core OpenAPI specification.
- Verify the public deployment allows login, logout, account switching, and scoped reads, while direct API attempts at every business mutation return the uniform read-only error with no business side effects.
- Verify public deployment cannot invoke the real AI provider or execute AI work; seeded results remain visible only to authorized staff.
- Verify ordinary Seed can be run repeatedly without clearing existing data, duplicating fixtures, or triggering AI calls.
- Verify complete business capability with read-only mode disabled; no feature may be removed merely because the public deployment is read only.
- Validate both deployment configurations and the independent production entrypoints needed by the full-business system.
- Run repository lint, typecheck, test, and build checks, database generation for schema changes, and affected image/startup checks as required by AGENTS.md. The initial PRD's existing Markdown table formatting may remain temporarily unchanged per user instruction.

## Handoff to Design and Task Breakdown

- No further product clarification is currently blocking the MVP Spec.
- UI internationalization uses next-intl without locale routing. The library decision is confirmed; exact versions and implementation compatibility remain to be verified against all ten gates above, including unchanged App Router directories, no language rewrites, Cookie-based server rendering, RSC and `<html lang>` updates, draft preservation, Cache Components, and production/browser checks.
- Authorization choices are confirmed: single-role accounts, three fixed roles, and the minimal API-local CASL approach above. Prefer a compatible stable `@casl/ability` v7 release; exact version selection and runtime compatibility require later implementation verification.
- OpenAPI generation and presentation choices are confirmed: `@hono/zod-openapi` with shared Zod contracts and Scalar. Exact stable versions and integration compatibility require later implementation verification.
- Test and Web choices are confirmed: Vitest for rules and integration tests, Playwright for key journeys, isolated PostgreSQL/Redis through `compose.test.yaml`, TanStack Query for client-side server state, and React Hook Form with the Zod resolver for forms. Verify concrete versions and Zod 4, React, and Next.js compatibility during implementation.
- API shapes, schema fields, the read-only configuration name and error code, basic limiter settings, and test organization are design or implementation details within this scope. AI SDK, provider, initial model, structured-output validation, and timeout choices are confirmed above; exact stable package versions and actual runtime compatibility require later implementation verification.
- Preserve settled requirements and architecture. Do not reopen accepted failure limitations or add public-demo protection infrastructure beyond the confirmed controls.
- Shared understanding of product scope, AI integration choices, the minimal CASL authorization approach, OpenAPI generation/presentation choices, and the test and Web choices above is confirmed. The approved breakdown is now published as [14 P0 and 3 P1 tickets](issues/), with unchanged original dependency edges. [Ticket 18](issues/18-login-navigation.md) records the subsequently approved login correction and depends on delivered Tickets 01, 02, and 15. [Ticket 19](issues/19-request-action-feedback.md) records the remaining request-action feedback gaps across existing pages. Each ticket links this Spec, required engineering/design sources, and its relevant prototypes or an explicit no-prototype boundary. Publishing and documenting tickets does not authorize coding; implement only a separately assigned ticket after reading those sources. Preserve both deployment modes and the minimal event-history/HTTP-polling boundaries without further expansion.

## Existing Implementation Facts

- The repository currently provides an authenticated starter, not the ticket product.
- Better Auth email/password and cookie sessions already exist. The starter exposes sign-up, which conflicts with the confirmed no-public-registration requirement and must be removed when implementing the product.
- Ticket models, role-based resource authorization, AI analysis, and the queue worker are not implemented yet.
- Existing architecture and ADR decisions remain in force unless explicitly revisited.
