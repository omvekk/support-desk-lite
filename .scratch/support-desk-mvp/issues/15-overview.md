# 15: Role-appropriate Overview

**What to build:** Agent sees a concise summary of their current tickets, while Admin sees the authorized global summary and unassigned tickets. This is an optional enhancement and does not block the P0 launch.

**Priority:** P1

**Blocked by:** [04: Role-scoped ticket lists and status filtering](04-scoped-ticket-lists.md).

**Status:** ready-for-agent

**Source:** [Final Spec](../spec.md) P1 scope and the initial PRD's unchanged Overview requirements, subject to confirmed architecture, authorization, and design rules.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** There is no dedicated approved Overview HTML. Use the [desk list](../../../prototypes/desk-tickets.html) and [desk detail](../../../prototypes/desk-ticket-detail.html) only for the established visual vocabulary, together with DESIGN.md. Do not represent the review index or an existing list as an approved Overview screen; P1 behavior remains bounded by the Spec.

- [ ] Browser-check the Overview implementation in both languages and relevant viewport sizes against DESIGN.md and the linked desk visual vocabulary. State explicitly that no dedicated Overview HTML exists; keep this P1 design within the approved scope rather than claiming a preapproved page match.
- [ ] Provide scoped counts for Open, In Progress, Waiting Customer, and Resolved and a concise recent/high-priority view for Agent. Admin gets the corresponding global/unassigned view. Do not add reports, trends, SLA, presence, or a new analytics system.
- [ ] Add only necessary aggregate/list queries, shared Zod schemas, typed Hono RPC, maintained OpenAPI success/error definitions, and runtime response validation. Reuse ordinary ticket data; no separate read model or materialized event projection framework.
- [ ] CASL describes access while Drizzle SQL aggregates enforce current resource scope. Agent counts exclude other Agents' tickets, Admin sees the permitted global scope, and Disabled/unauthenticated callers are rejected. Do not aggregate all rows in memory or expose internal information to Customer.
- [ ] Match the confirmed shared visual system using existing UI primitives; do not invent an unapproved dashboard design system. next-intl translates labels and common status names, native Intl formats counts/times, and user content remains original. Use the same activity semantics as the scoped lists.
- [ ] TanStack Query manages client server-data and refresh; local React state handles transient controls. Account switching clears previous-account business cache without changing language or losing unrelated local drafts. Do not introduce a global state store simply for aggregate results.
- [ ] Overview is read-only in both modes. Public Demo uses normal authorized reads and performs no business writes, enqueueing, or AI calls. No mutation or authorization bypass is added by navigation from summary cards.
- [ ] Vitest API/database tests verify per-role counts, current-assignment scope, unassigned handling, visibility, and stable activity-based ordering. Focused browser tests cover localized overview/empty/error states and read-only navigation, not the complete permission matrix.
- [ ] Run repository checks and required migration/dependency/image verification for actual changes; fix introduced failures and separately report existing lint. This P1 ticket does not become a prerequisite for P0 deployment.
