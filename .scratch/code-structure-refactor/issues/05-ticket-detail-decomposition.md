# 05: Decompose Ticket detail while preserving staff and Customer workflows

**What to build:** Customers and authorized staff can read and act on Ticket details exactly as before, while detail coordination, timeline/information sections, field/Assignee/lifecycle actions, and conversation composition have cohesive ownership instead of concentrating in one large view.

**Blocked by:** 04: Group Web features and centralize their request and cache ownership.

**Status:** ready-for-agent

**Source:** [Code Structure Refactor Spec](../spec.md)'s detail, drafts, and Testing Decisions; User Stories 11–14, 17–19, 21–27. Read the MVP product specification, engineering rules, architecture, glossary, ADRs, DESIGN.md, and the mapped Customer/staff detail prototypes with shared styles/scripts and their AI/read-only states.

**Required reading:** [MVP product specification](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [glossary](../../../GLOSSARY.md), [response-contract ADR](../../../docs/adr/0001-unified-api-response-contract.md), and [CASL ADR](../../../docs/adr/0002-api-local-casl-authorization.md).

**Design context:** [DESIGN.md](../../../DESIGN.md), [prototype map](../../support-desk-mvp/spec.md#prototype-and-ticket-map), [shared styles](../../../prototypes/assets/app.css), [interaction script](../../../prototypes/assets/app.js), and [translations](../../../prototypes/assets/i18n.js).

**Mapped pages:** [Customer detail](../../../prototypes/portal-ticket-detail.html), [staff detail](../../../prototypes/desk-ticket-detail.html), [pending analysis](../../../prototypes/desk-ticket-detail.html?ai=pending), [failed analysis](../../../prototypes/desk-ticket-detail.html?ai=failed), and [read-only detail](../../../prototypes/desk-ticket-detail.html?mode=readonly).

- [ ] Separate detail/query coordination, timeline/information rendering, and lifecycle/field/Assignee operations at meaningful seams. Extract stateful hooks only where they hide real coordination; do not replace the large view with an equally large hook or forwarding-only layers.
- [ ] Use the completed feature-owned requests, query keys, and refresh interface. Preserve loading, polling, error/retry, older-message pagination, mutation results, and refresh behavior without changing API contracts or server authorization.
- [ ] Preserve Customer versus Agent/Admin visibility and available actions, including ownership, current assignment, internal events/notes, AI analysis, read-only mode, Closed, and Resolved behavior.
- [ ] Preserve status operations, reply/status intent, Customer closure confirmation, manual category/priority confirmation, Admin assignment, analysis resubmission, and associated pending/error feedback and focus behavior.
- [ ] Keep Public Reply and Internal Note drafts independent and page-local. Preserve their values across polling, refresh, language change, and unrelated mutations; clear only the successfully submitted draft. Extraction must not introduce resets or remounts that discard input.
- [ ] Preserve AI Suggestion insertion confirmation, editor focus, editable review, and explicit manual sending. No automatic Public Reply, locale-based AI translation, or new persistent draft behavior is introduced.
- [ ] Reuse role-appropriate views and focused components within the shared ticket feature without duplicating complete Portal/Desk implementations or creating a generalized role-rendering framework.
- [ ] Verify production browser journeys for detail reads, conversation, AI insertion/analysis states, lifecycle, field updates, assignment changes, read-only behavior, retries, and representative failures. Include draft preservation during locale/polling updates and account cleanup; do not replicate server permission matrices in browser tests.
- [ ] Compare English/Chinese wide/narrow detail pages and relevant mapped states with approved prototypes and DESIGN.md, including keyboard focus, dialogs, timeline, local times, responsive layout, and reduced-motion/request feedback behavior.
- [ ] Update relevant architecture descriptions. Run lint, typecheck, tests, production build, and applicable browser checks with isolated resources and deterministic AI substitutes. If this is the final outstanding refactor slice, run the complete production browser regression set before declaring the refactor complete. Record inherited failures separately and avoid per-file unit-test mandates.

## Comments

- 2026-11-06: Published from the user-approved six-ticket breakdown. Scope is ticket publication only; implementation has not started.
