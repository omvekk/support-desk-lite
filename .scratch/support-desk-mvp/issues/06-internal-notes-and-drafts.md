# 06: Internal Notes and independent message drafts

**What to build:** Authorized support staff can switch between Public Reply and Internal Note, keeping independent unsent drafts, and send a note visible only to authorized staff. Customer views, counts, and activity never reveal internal content.

**Priority:** P0

**Blocked by:** [05: Public conversation and Customer replies](05-public-conversation.md).

**Status:** resolved

**Source:** [Final Spec](../spec.md), Internal Note, independent drafts, query/DTO isolation, activity visibility, and the next-intl acceptance gates.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** [Staff composer and Internal Notes](../../../prototypes/desk-ticket-detail.html), [Closed staff detail](../../../prototypes/desk-ticket-detail.html?state=closed), and [read-only staff detail](../../../prototypes/desk-ticket-detail.html?mode=readonly). Compare the two draft modes and the [Customer view](../../../prototypes/portal-ticket-detail.html) that must exclude internal content.

- [x] Before implementing UI changes, inspect the linked prototype pages and shared resources. Compare the rendered result in a browser with those pages and DESIGN.md in both languages and relevant desktop/narrow layouts, including the applicable mapped states. Record and resolve differences against the scoped source authorities; tests passing alone do not demonstrate visual/interaction alignment.
- [x] Add typed Internal Note creation and authorized retrieval behavior using the existing message model as appropriate, shared schemas, maintained OpenAPI/error definitions, and response runtime validation. API input and permissions prevent Customer creation of internal content.
- [x] Current Assignee and Admin can read/write Internal Notes on accessible non-Closed tickets; notes do not change ticket state. Disabled users and former Assignees cannot use old sessions or pages to bypass execution-time authorization.
- [x] Express permissions in CASL, enforce visibility in Drizzle queries and role-specific DTOs, and recheck current assignment during writes. Customer messages, pagination/counts, events, and responses exclude Internal Notes; a frontend message-type toggle is not a security boundary.
- [x] Internal Notes update only appropriate Support activity and never Customer-visible activity. Preserve list display/order rules and UTC timestamp contracts; AI task phase changes do not become ticket activity.
- [x] Match the approved shared composer and staff timeline, maintaining two independent page-local React/form draft states. Switching type restores the corresponding draft, never transfers Internal Note text into Public Reply, and successful sending clears only the submitted type. Use React Hook Form with the Zod resolver where suitable, without duplicating draft data in TanStack Query or a global store.
- [x] Both actual drafts and other unsent form values survive client language switching, Server Component refresh, normal polling, and manual data refresh. Avoid locale keys, component remounts, or automatic form resets that discard input. Recheck Ticket 01's state-preservation mechanism against the real business composer.
- [x] Use next-intl for message-type controls, labels, validation, feedback, and common status labels, retaining original user and note content. Maintain keyboard/focus behavior, read-only explanations, and hydration-safe native Intl time display.
- [x] Every note write reuses the uniform API business-write restriction; public Demo supports authorized reads only and exposes no alternate write, queue, or AI path.
- [x] Real PostgreSQL API tests cover cross-user/Agent access, Customer exclusion including counts, stale-assignment writes, Closed/Disabled rejection, and activity clocks. Playwright covers repeated draft switching, note submission clearing only its draft, language switching, polling, and confirmation that internal text never appears in the public composer.
- [x] Run repository checks and migration/image validation for actual changes, fixing introduced failures while separately reporting the existing lint baseline. Do not introduce persistent drafts, a shared UI package, or a generic messaging framework.

## Completion comments

- Added strict shared schemas for Internal Note requests and staff-only responses, typed Hono RPC access, OpenAPI documentation, and response validation. Customer responses retain their separate public-only schema.
- Added CASL authorization and a transactional write that locks the ticket, rechecks current assignment, stores the internal message, and advances only `supportUpdatedAt`. It does not change ticket state, `customerUpdatedAt`, or create a `TicketEvent`.
- Extended the existing Staff message timeline and added separate page-local React Hook Form state for Public Reply and Internal Note. Mode-specific panel keys prevent React DOM reuse from carrying note text into the public textarea. Each successful mutation resets only its own form and refreshes ticket messages, detail, and list data.
- Real PostgreSQL integration coverage verifies Customer/cross-user/other-Agent/stale-assignment denial, Disabled/Closed/read-only rejection, customer visibility and list counts, no note events, support-only activity clock updates, and transaction rollback.
- Production Playwright passed with desktop/narrow Customer and Staff views in English and Chinese. It verifies separate draft switching, locale/RSC refresh, manual refresh, a full 15-second polling interval, both one-form-only reset directions, Customer response/composer isolation, and Closed/read-only composer notices. Prototype pages were rendered in-browser and compared in both languages and viewport sizes.
- `corepack pnpm typecheck`, `corepack pnpm test` (API 80, contracts 15, Web 18), and `corepack pnpm build` passed. `corepack pnpm lint` still exits non-zero on the integration baseline (62 errors, 200 warnings, 60 infos); Biome JSON comparison found no added or removed diagnostics. Changed-file Biome checks passed.
- No database schema changed, so `db:generate` was not needed. Isolated test Compose volumes, build outputs, `node_modules`, Playwright results, and temporary package-store copies were removed.
