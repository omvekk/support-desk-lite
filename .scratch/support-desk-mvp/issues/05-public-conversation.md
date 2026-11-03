# 05: Public conversation and Customer replies

**What to build:** The owning Customer and authorized support staff can read and send Public Replies on a ticket. Customer replies reopen Waiting Customer or Resolved tickets as specified, and readers see fresh authorized conversation without losing an unsent reply.

**Priority:** P0

**Blocked by:** [03: Customer ticket creation with Round Robin assignment](03-create-and-assign-ticket.md).

**Status:** resolved

**Source:** [Final Spec](../spec.md), Public Reply, lifecycle, minimal events, activity visibility, and simple polling requirements.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** [Customer conversation](../../../prototypes/portal-ticket-detail.html), [staff conversation](../../../prototypes/desk-ticket-detail.html), [Closed Customer detail](../../../prototypes/portal-ticket-detail.html?state=closed), and [read-only Customer detail](../../../prototypes/portal-ticket-detail.html?mode=readonly). Inspect the message timeline, public composer, event labels, and refresh/draft behavior.

- [x] Before implementing UI changes, inspect the linked prototype pages and shared resources. Compare the rendered result in a browser with those pages and DESIGN.md in both languages and relevant desktop/narrow layouts, including the applicable mapped states. Record and resolve differences against the scoped source authorities; tests passing alone do not demonstrate visual/interaction alignment.
- [x] Add stable paginated message retrieval and explicit public-reply operations using shared Zod schemas, typed Hono RPC, maintained OpenAPI definitions, normalized errors/request IDs, and response runtime validation. The initial description remains the original message used by later AI analysis.
- [x] Owning Customer, current Assignee, and Admin may access the permitted public conversation. Enforce concrete-resource CASL permissions and Drizzle scopes/conditional writes; reject cross-Customer and cross-Agent access, Disabled users, and execution-time assignment changes.
- [x] Customer replies in Waiting Customer or Resolved transition the ticket to In Progress; replies in Open or In Progress preserve state. Ordinary staff Public Replies preserve state. Closed tickets reject new messages. Ticket 07 supplies the remaining explicit support transitions and Customer closure operations.
- [x] Commit a message and any associated state change and state event together. Store raw state values in events, rendering labels in the current UI locale. Customer can see only authorized creation/state events; internal assignment history must not leak through this conversation view.
- [x] Public Replies and visible state changes advance Customer and Support activity appropriately. Return UTC timestamps; do not derive Customer ordering from internal activity or AI task phases.
- [x] Render the approved public timeline and reply composer. Keep the reply draft in page-local React/form state, use the confirmed form tools where appropriate, retain input on failure and language switching, and clear it only after successful sending. Do not persist drafts server-side or add cross-device synchronization.
- [x] Use TanStack Query over Hono RPC for simple detail-page HTTP polling and manual refresh. A 15-second normal interval is acceptable under the Spec. Refresh saved messages/state without resetting the draft, duplicate-message rendering, or stale-account cache leaks; do not add WebSocket, SSE, Pub/Sub, or a real-time service.
- [x] Localize interface states, validation, feedback, event labels, and action controls with next-intl and the common five-state resources. Preserve original message content. Use native Intl and hydration-safe browser-local time for timestamps.
- [x] Reuse Ticket 03's write restriction for direct API attempts as well as disabled/hidden public-Demo controls. Public read-only mode allows scoped conversation reads but never sends a reply, enqueues work, or invokes AI.
- [x] Vitest with real PostgreSQL verifies scoped pagination, Closed rejection, Customer reopen rules, atomic rollback, stale-Assignee rejection, visibility/activity changes, and read-only enforcement. Focused browser tests verify sending, failure input retention, and refresh/language-switch draft preservation. Run repository checks and required schema/image validation; distinguish existing lint failures from new ones.

## Completion comments

- Added strict shared DTOs and typed API routes for stable keyset message pages and atomic Public Reply writes. The API rechecks ticket scope and current Agent assignment under a row lock, restricts Customer pages to public messages, and commits state/event changes with the message and both activity clocks.
- Added Customer/Staff conversation rendering, localized reply/read-only/Closed states, role-appropriate activity timestamps, manual refresh, stable merged timeline ordering, and 15-second polling. The page-local reply form survives refreshes and locale changes, retains failures, and clears only after a successful send.
- Real PostgreSQL coverage: API suite 8 files / 75 tests, including pagination, role scope, visibility, Waiting Customer/Resolved reopen, Closed rejection, read-only enforcement, stale assignment, activity clocks, and transaction rollback. Contracts: 13 tests; Web: 18 tests.
- Production Playwright detail journey passed: first message, successful reply, simulated API failure with retained input, manual refresh plus a full polling interval, language-switch draft retention, and Customer/Staff detail screenshots in both locales at desktop and narrow widths.
- `corepack pnpm typecheck`, `corepack pnpm test`, and `corepack pnpm build` passed. `corepack pnpm lint` reports the existing integration baseline of 62 errors, 200 warnings, and 60 infos; no diagnostics were added in modified files. No database schema changed, so no migration was generated. The isolated test Compose volumes and worktree build/test artifacts were removed.
