# 19: Clear progress feedback for request actions

**What to build:** Users can tell when a request-backed action is running, and cannot accidentally start it repeatedly. Complete the missing disabled and loading feedback on existing actions without changing their business behavior.

**Priority:** P1

**Blocked by:** [18: Direct login navigation and role-specific landing](18-login-navigation.md).

**Status:** resolved

**Source:** [Final Spec: confirmed request-action progress feedback](../spec.md#confirmed-request-action-progress-feedback), approved follow-up discussion on 2026-11-04.

**Required reading:** [AGENTS.md](../../../AGENTS.md), the complete [Final Spec](../spec.md), [architecture](../../../docs/architecture.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). For each touched UI, read its existing delivery ticket and inspect mapped HTML prototypes plus shared styles/scripts/translations according to the Spec prototype map.

**Design and prototypes:** Reuse the established button, feedback, spinner, and disabled styles. Relevant references include the [Customer list](../../../prototypes/portal-tickets.html), [Support Desk list](../../../prototypes/desk-tickets.html), and [Support Desk detail](../../../prototypes/desk-ticket-detail.html) with their linked scenarios. The Overview has no dedicated approved HTML; use existing desk references only for visual vocabulary. Do not invent a new interaction or design system.

## Acceptance criteria

- [x] Audit request-triggering controls on the touched pages and preserve existing behavior. Keep this ticket limited to visible user actions; do not add debounce, polling changes, endpoint changes, retry-policy changes, or a generic loading-button abstraction.
- [x] Add disabled and localized progress feedback to Customer and Support Desk list retry actions, the message-load retry action on ticket detail, and Overview retry while their corresponding request is active. Prevent repeated activation; retain a visible spinner while retrying.
- [x] Add visible progress feedback to workspace sign-out while retaining its existing duplicate-click lock. Keep the accessible action name meaningful while the icon changes to a spinner.
- [x] While confirming ticket closure is pending, prevent another confirmation and prevent dismissing the confirmation as though the request had been canceled. Show localized progress feedback; keep failure recovery understandable.
- [x] For request-backed create/send/field-save actions that already disable controls and change text, add the small inline spinner alongside the current localized pending text where it improves recognition. Preserve form values and existing independent message drafts on failure and success.
- [x] Preserve good existing patterns: the detail refresh button already disables and spins; AI resubmission disables and spins; older-message loading disables and changes text. Do not duplicate or degrade those states. Filter selection, locale switching, pagination without an outstanding request, and local menus are not spinner actions.
- [x] Pending controls expose appropriate disabled/busy state to assistive technology, and progress text/spinner does not replace a clear localized action label. Respect reduced-motion preferences for any new animation.
- [x] Compare changed screens in both languages and relevant wide/narrow layouts against DESIGN.md and linked prototypes. Verify pending, success, and failure states and that rapid repeated activation produces only one in-flight action.
- [x] Run the repository checks required by AGENTS.md; report pre-existing lint or skipped integration-test conditions separately. No database, dependency, Docker, or workspace change is expected.

## Comments

- 2026-11-04: Scope was split from Ticket 18. Login submission spinner and authentication lock remain in Ticket 18; this P1 ticket covers remaining request actions. Ticket 18 is the dependency because its login flow must be settled before applying the shared pending-state review.


## Completion comments

- 2026-11-04: Implemented against the delivered Ticket 18 login/query-lifecycle baseline (`1f44fdd`, `c40cf38`). Audited visible request actions: Customer/Staff list retries, message retries, Overview retries, workspace sign-out, closure confirmation, ticket creation, Public Reply, Internal Note, category/priority confirmation, status changes, and assignment. Existing refresh, AI resubmission, older-message loading, local filters/menus, locale selection, and pagination behavior are preserved.
- Retry controls retain their error panel while refetching, disable repeated activation, expose busy state, and show localized progress text with an inline spinner. TanStack Query returns a no-data refetch to pending, so the panels use its cumulative `isFetched` flag to remain visible during retry. Request policies and polling intervals are unchanged.
- Workspace logout keeps the workspace mounted during its request, preserves cache/session cancellation semantics, and adds a synchronous duplicate-call guard, meaningful localized accessible name, spinner, and announced progress. Desktop status text remains visible; narrow Portal navigation keeps that text accessible through `sr-only` to avoid squeezing the brand/language control.
- Closure confirmation disables both confirmation and cancellation and prevents Escape dismissal while pending. Failure leaves the dialog open with its error and restores both actions. Creation, message submissions, field confirmation, assignment, and direct status updates reuse inline Lucide spinners and localized pending feedback; successful message submission still clears only its own draft. New animation respects reduced-motion preferences.
- Production Playwright: four focused journeys passed (4/4), with delayed/error HTTP responses, repeated activation, retry success, logout failure/success, bilingual wide/narrow closure, creation failure/success, independent Public Reply/Internal Note drafts, field/status failures, locale changes during pending submissions, and reduced-motion checks. Reviewed pending screenshots against the mapped HTML pages, shared assets, and DESIGN.md. All mapped page types were rendered in English/Chinese at wide/narrow sizes; Overview uses the existing desk visual vocabulary without a new prototype.
- `corepack pnpm typecheck` and the production `corepack pnpm build` passed. Changed-file Biome and `git diff --check` passed. Root `corepack pnpm lint` retains 62 errors, 200 warnings, and 60 infos; comparing its JSON diagnostics with an archived `c40cf38` baseline found zero added or removed diagnostics.
- Full `corepack pnpm test` was run against freshly recreated isolated PostgreSQL/Redis with both test connection variables configured: contracts 30/30 and Web 28/28 passed; API 175/176 passed. The unchanged Worker stalled-job recovery test timed out at 15 seconds in the full suite; the Worker file passed 10/10 when run separately. No integration tests were skipped. Earlier mixed test runs were discarded because browser-seeded demo tickets affect Admin list-count expectations; the clean final run passed those list tests. The remaining Worker full-suite timeout is reported separately from this UI delivery.
- Database schema, API endpoints, dependencies, Docker, and workspace configuration are unchanged. No migration generation, image rebuild, or real AI-provider request is needed for this UI-only slice.

## Standards

No confirmed documented-standard violations or actionable heuristic smells remain. Repeated inline spinner JSX follows the ticket's explicit prohibition on a generic loading-button abstraction.

## Spec

No missing requirements, scope expansion, or incorrect behavior remain after review. The review identified missing progress for direct status changes; localized saving feedback, spinner, and busy state were added and browser-tested. Final narrow logout feedback was re-reviewed and accepted.

Review summary: Standards 0 remaining findings; Spec 0 remaining findings (1 initial omission fixed).
