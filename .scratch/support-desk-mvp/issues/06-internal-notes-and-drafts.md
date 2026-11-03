# 06: Internal Notes and independent message drafts

**What to build:** Authorized support staff can switch between Public Reply and Internal Note, keeping independent unsent drafts, and send a note visible only to authorized staff. Customer views, counts, and activity never reveal internal content.

**Priority:** P0

**Blocked by:** [05: Public conversation and Customer replies](05-public-conversation.md).

**Status:** ready-for-agent

**Source:** [Final Spec](../spec.md), Internal Note, independent drafts, query/DTO isolation, activity visibility, and the next-intl acceptance gates.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** [Staff composer and Internal Notes](../../../prototypes/desk-ticket-detail.html), [Closed staff detail](../../../prototypes/desk-ticket-detail.html?state=closed), and [read-only staff detail](../../../prototypes/desk-ticket-detail.html?mode=readonly). Compare the two draft modes and the [Customer view](../../../prototypes/portal-ticket-detail.html) that must exclude internal content.

- [ ] Before implementing UI changes, inspect the linked prototype pages and shared resources. Compare the rendered result in a browser with those pages and DESIGN.md in both languages and relevant desktop/narrow layouts, including the applicable mapped states. Record and resolve differences against the scoped source authorities; tests passing alone do not demonstrate visual/interaction alignment.
- [ ] Add typed Internal Note creation and authorized retrieval behavior using the existing message model as appropriate, shared schemas, maintained OpenAPI/error definitions, and response runtime validation. API input and permissions prevent Customer creation of internal content.
- [ ] Current Assignee and Admin can read/write Internal Notes on accessible non-Closed tickets; notes do not change ticket state. Disabled users and former Assignees cannot use old sessions or pages to bypass execution-time authorization.
- [ ] Express permissions in CASL, enforce visibility in Drizzle queries and role-specific DTOs, and recheck current assignment during writes. Customer messages, pagination/counts, events, and responses exclude Internal Notes; a frontend message-type toggle is not a security boundary.
- [ ] Internal Notes update only appropriate Support activity and never Customer-visible activity. Preserve list display/order rules and UTC timestamp contracts; AI task phase changes do not become ticket activity.
- [ ] Match the approved shared composer and staff timeline, maintaining two independent page-local React/form draft states. Switching type restores the corresponding draft, never transfers Internal Note text into Public Reply, and successful sending clears only the submitted type. Use React Hook Form with the Zod resolver where suitable, without duplicating draft data in TanStack Query or a global store.
- [ ] Both actual drafts and other unsent form values survive client language switching, Server Component refresh, normal polling, and manual data refresh. Avoid locale keys, component remounts, or automatic form resets that discard input. Recheck Ticket 01's state-preservation mechanism against the real business composer.
- [ ] Use next-intl for message-type controls, labels, validation, feedback, and common status labels, retaining original user and note content. Maintain keyboard/focus behavior, read-only explanations, and hydration-safe native Intl time display.
- [ ] Every note write reuses the uniform API business-write restriction; public Demo supports authorized reads only and exposes no alternate write, queue, or AI path.
- [ ] Real PostgreSQL API tests cover cross-user/Agent access, Customer exclusion including counts, stale-assignment writes, Closed/Disabled rejection, and activity clocks. Playwright covers repeated draft switching, note submission clearing only its draft, language switching, polling, and confirmation that internal text never appears in the public composer.
- [ ] Run repository checks and migration/image validation for actual changes, fixing introduced failures while separately reporting the existing lint baseline. Do not introduce persistent drafts, a shared UI package, or a generic messaging framework.
