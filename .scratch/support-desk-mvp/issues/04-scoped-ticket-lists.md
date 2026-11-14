# 04: Role-scoped ticket lists and status filtering

**What to build:** Customer, Agent, and Admin browse the tickets they are entitled to see, with stable pagination, basic status filtering, and role-appropriate latest activity. Admin can include unassigned tickets. Lists update after operations without leaking another role's data.

**Priority:** P0

**Blocked by:** [03: Customer ticket creation with Round Robin assignment](03-create-and-assign-ticket.md).

**Status:** resolved

**Source:** [Final Spec](../spec.md), especially activity visibility, authorization, pagination, bilingual state labels, and P0/P1 boundaries.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** [Customer list](../../../prototypes/portal-tickets.html), [Admin list](../../../prototypes/desk-tickets.html), and [Agent list](../../../prototypes/desk-tickets.html?role=agent). Prototype search/combined-filter controls do not make Ticket 16 scope part of this P0 ticket.

- [x] Before implementing UI changes, inspect the linked prototype pages and shared resources. Compare the rendered result in a browser with those pages and DESIGN.md in both languages and relevant desktop/narrow layouts, including the applicable mapped states. Record and resolve differences against the scoped source authorities; tests passing alone do not demonstrate visual/interaction alignment.
- [x] Implement list request/response schemas, typed Hono RPC use, appropriate SQL ordering/indexes, and core OpenAPI success/error definitions. Enforce pagination and filtering in Drizzle queries, including counts; never fetch all records and filter authorized rows in memory.
- [x] Customer sees only their own tickets, Agent only tickets currently assigned to them, and Admin all tickets including unassigned tickets. CASL expresses access rules while Drizzle query scopes enforce them. Reject Disabled sessions and unauthorized filters/actions with the established error semantics.
- [x] Distinguish Customer-visible and Support Desk activity times. Customer activity reflects only customer-visible changes, such as Public Replies and visible state changes. Internal Notes and internal reassignment do not advance Customer activity; Support Desk can reflect authorized internal business activity. Each list sorts by the same activity time it displays.
- [x] AI task phase changes do not update ticket activity time for either interface. Later tickets must preserve this rule. Use ordinary timestamp fields or straightforward queries, not an independent read model, event projection system, or event bus.
- [x] Render the approved Customer Portal and Support Desk list layouts with loading, empty, failure, and paginated states. Basic status filtering is P0; complex combined filters and search improvements remain in Ticket 16. Do not introduce a generalized table framework.
- [x] Use the same next-intl state resources in filters and badges: Open/待处理, In Progress/进行中, Waiting Customer/待客户回复, Resolved/已解决, Closed/已关闭. Localize other interface labels/errors and format counts and times through native Intl; browser-local time must be hydration-safe. Original ticket subjects and account names remain unchanged.
- [x] TanStack Query manages client server-data by authenticated identity and list parameters. Keep purely local UI state local, clear former-account caches on account switching, and prevent late responses restoring old data. Language changes update labels without mutating business values.
- [x] Scoped list reads work in public read-only mode with clear Demo context. Do not add a mutation through a filter/list control or bypass the uniform write restriction for convenience.
- [x] Use real PostgreSQL API integration tests for list/count isolation, stable ordering across pages, status filtering, unassigned access, and differing Customer/Support activity times. Fixture changes to internal versus customer-visible timestamps must prove Customer ordering uses only its own activity clock. Actual Internal Note, reassignment, and AI-phase mutation effects are additionally verified when Tickets 06, 08, and 10 implement them; those later interfaces are not prerequisites for this slice. Add focused bilingual list browser checks rather than duplicating the full permission matrix in UI tests.
- [x] Run repository lint/typecheck/test/build and required migration generation or image checks for actual changes. Fix introduced failures, retain the accepted PRD-format exception, and report unrelated existing lint issues separately.

## Comments

- Implemented on `ticket/04-scoped-ticket-lists`. The Hono route returns Customer-, Agent-, and Admin-scoped pages, role-specific DTOs, scoped status counts, stable ordering, and pagination. Drizzle SQL applies role/status scopes; CASL verifies returned page rows. Customer and Support Desk queries retain the Ticket 03 `customerUpdatedAt` and `supportUpdatedAt` clocks without changing write behavior. Added one consolidated migration for activity-order indexes.
- Added real PostgreSQL integration coverage for role isolation, unassigned Admin access, status counts/filtering, unsupported P1 parameters, pagination, and opposing Customer/Support activity ordering. Full `corepack pnpm test` passed against the isolated test Compose database: API 64, Contracts 8, Web 18 tests.
- Production Playwright passed Customer, Agent, and Admin journeys covering list scope, filters, empty state, pagination, language switching, and desktop/narrow layouts. Compared rendered English/Chinese Portal and Desk pages to the linked prototypes; adjusted filter selection, Customer mobile title flow, primary action styling, and mobile drawer timing to match the approved design. Screenshots are in ignored `apps/web/test-results/` and are removed during cleanup.
- `corepack pnpm typecheck` and `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` passed. `corepack pnpm lint` remains at the integration baseline (62 errors, 200 warnings, 60 infos); Biome JSON comparison against base `4c15fd0c623fbb13b6892ce8634f208540c9dd33` found zero added or removed diagnostics. Changed-file Biome check passed.
