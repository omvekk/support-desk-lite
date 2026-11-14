# 15: Role-appropriate Overview

**What to build:** Agent sees a concise summary of their current tickets, while Admin sees the authorized global summary and unassigned tickets. This is an optional enhancement and does not block the P0 launch.

**Priority:** P1

**Blocked by:** [04: Role-scoped ticket lists and status filtering](04-scoped-ticket-lists.md).

**Status:** resolved

**Source:** [Final Spec](../spec.md) P1 scope and the initial PRD's unchanged Overview requirements, subject to confirmed architecture, authorization, and design rules.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** There is no dedicated approved Overview HTML. Use the [desk list](../../../prototypes/desk-tickets.html) and [desk detail](../../../prototypes/desk-ticket-detail.html) only for the established visual vocabulary, together with DESIGN.md. Do not represent the review index or an existing list as an approved Overview screen; P1 behavior remains bounded by the Spec.

- [x] Browser-check the Overview implementation in both languages and relevant viewport sizes against DESIGN.md and the linked desk visual vocabulary. State explicitly that no dedicated Overview HTML exists; keep this P1 design within the approved scope rather than claiming a preapproved page match.
- [x] Provide scoped counts for Open, In Progress, Waiting Customer, and Resolved and a concise recent/high-priority view for Agent. Admin gets the corresponding global/unassigned view. Do not add reports, trends, SLA, presence, or a new analytics system.
- [x] Add only necessary aggregate/list queries, shared Zod schemas, typed Hono RPC, maintained OpenAPI success/error definitions, and runtime response validation. Reuse ordinary ticket data; no separate read model or materialized event projection framework.
- [x] CASL describes access while Drizzle SQL aggregates enforce current resource scope. Agent counts exclude other Agents' tickets, Admin sees the permitted global scope, and Disabled/unauthenticated callers are rejected. Do not aggregate all rows in memory or expose internal information to Customer.
- [x] Match the confirmed shared visual system using existing UI primitives; do not invent an unapproved dashboard design system. next-intl translates labels and common status names, native Intl formats counts/times, and user content remains original. Use the same activity semantics as the scoped lists.
- [x] TanStack Query manages client server-data and refresh; local React state handles transient controls. Account switching clears previous-account business cache without changing language or losing unrelated local drafts. Do not introduce a global state store simply for aggregate results.
- [x] Overview is read-only in both modes. Public Demo uses normal authorized reads and performs no business writes, enqueueing, or AI calls. No mutation or authorization bypass is added by navigation from summary cards.
- [x] Vitest API/database tests verify per-role counts, current-assignment scope, unassigned handling, visibility, and stable activity-based ordering. Focused browser tests cover localized overview/empty/error states and read-only navigation, not the complete permission matrix.
- [x] Run repository checks and required migration/dependency/image verification for actual changes; fix introduced failures and separately report existing lint. This P1 ticket does not become a prerequisite for P0 deployment.

## Comments

- No dedicated approved Overview HTML exists. The desk list and detail prototypes were inspected in a browser only as references for their shared typography, color tokens, sidebar, badges, ticket rows, and compact responsive navigation. The implementation stays within the P1 role-specific counts and ticket lists and does not claim to match an approved Overview screen.
- Added `GET /api/v1/overview` with shared strict role-discriminated Zod DTOs, typed Hono RPC, OpenAPI operation metadata and shared error envelopes, plus runtime response validation. The route reads only the server-resolved Active identity; query parameters cannot override its scope.
- Drizzle groups counts in SQL. Agent reads only tickets currently assigned to that Agent and gets up to five recent and high-priority summaries. Admin gets authorized global status counts and an unassigned count/list. Lists sort by `supportUpdatedAt DESC, id DESC`; Customer, internal notes, analysis fields, mutations, queue operations, and AI are absent. CASL describes role access and validates returned ticket scope.
- The Web page uses the existing workspace navigation and shared desk visual vocabulary, with translated labels and loading/error/retry/empty/read-only states. Counts and activity times use native `Intl`; subjects and customer names remain unchanged. TanStack Query keys overview data by authenticated account, and ticket links use the ordinary authorized detail route.
- PostgreSQL API coverage passed 3/3 for Agent/Admin scope, counts, unassigned handling, identity isolation, Active/Disabled/Customer visibility, activity ordering, and read-only access. After integration commit `e83d1f5`, focused OpenAPI/overview/ability API tests passed 15/15, Contracts passed 28/28, Web unit tests passed 18/18, and production Overview Playwright passed 2/2. Browser checks covered both roles, English/Chinese, desktop/narrow screens, loading/empty/error/retry, localized activity times, and read-only navigation with no business writes. Screenshots were inspected and removed during cleanup.
- `corepack pnpm typecheck` and `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` passed after integrating `e83d1f5`. Changed-file Biome checks passed. Root `corepack pnpm lint` remains at the existing baseline of 62 errors, 200 warnings, and 60 infos; the Biome JSON diagnostic multiset comparison against `e83d1f5` found zero added or removed diagnostics.
- Before integrating `e83d1f5`, the full root `corepack pnpm test` completed Contracts 28/28, Web 18/18, and API 151/152; the only failure was the existing BullMQ native stalled-job test timing out at 15 seconds. Two unrelated browser failures from the full run were separately reproduced on a clean detached `e83d1f5` baseline: the Login demo test uses a non-exact `Tickets` heading locator that also matches “No tickets yet”, and the ticket-creation test checks visibility of a hidden `<option>`. The focused Overview browser journeys pass.
- No database schema, dependency, migration, image, projection, report, trend, SLA, or presence changes were needed. Test Compose containers, volumes, network, the temporary baseline worktree, and generated browser artifacts were removed.

- 2026-11-04 follow-up: [Ticket 18](18-login-navigation.md) records the approved direct-login flow and Agent/Admin Overview default. Its pending implementation supersedes the former login-page account-switch/landing behavior where applicable; this ticket’s completed checklist and verification record remain historical. See the [updated Spec](../spec.md#confirmed-login-flow-and-default-landing).
