# 19: Clear progress feedback for request actions

**What to build:** Users can tell when a request-backed action is running, and cannot accidentally start it repeatedly. Complete the missing disabled and loading feedback on existing actions without changing their business behavior.

**Priority:** P1

**Blocked by:** [18: Direct login navigation and role-specific landing](18-login-navigation.md).

**Status:** ready-for-agent

**Source:** [Final Spec: confirmed request-action progress feedback](../spec.md#confirmed-request-action-progress-feedback), approved follow-up discussion on 2026-11-04.

**Required reading:** [AGENTS.md](../../../AGENTS.md), the complete [Final Spec](../spec.md), [architecture](../../../docs/architecture.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). For each touched UI, read its existing delivery ticket and inspect mapped HTML prototypes plus shared styles/scripts/translations according to the Spec prototype map.

**Design and prototypes:** Reuse the established button, feedback, spinner, and disabled styles. Relevant references include the [Customer list](../../../prototypes/portal-tickets.html), [Support Desk list](../../../prototypes/desk-tickets.html), and [Support Desk detail](../../../prototypes/desk-ticket-detail.html) with their linked scenarios. The Overview has no dedicated approved HTML; use existing desk references only for visual vocabulary. Do not invent a new interaction or design system.

## Acceptance criteria

- [ ] Audit request-triggering controls on the touched pages and preserve existing behavior. Keep this ticket limited to visible user actions; do not add debounce, polling changes, endpoint changes, retry-policy changes, or a generic loading-button abstraction.
- [ ] Add disabled and localized progress feedback to Customer and Support Desk list retry actions, the message-load retry action on ticket detail, and Overview retry while their corresponding request is active. Prevent repeated activation; retain a visible spinner while retrying.
- [ ] Add visible progress feedback to workspace sign-out while retaining its existing duplicate-click lock. Keep the accessible action name meaningful while the icon changes to a spinner.
- [ ] While confirming ticket closure is pending, prevent another confirmation and prevent dismissing the confirmation as though the request had been canceled. Show localized progress feedback; keep failure recovery understandable.
- [ ] For request-backed create/send/field-save actions that already disable controls and change text, add the small inline spinner alongside the current localized pending text where it improves recognition. Preserve form values and existing independent message drafts on failure and success.
- [ ] Preserve good existing patterns: the detail refresh button already disables and spins; AI resubmission disables and spins; older-message loading disables and changes text. Do not duplicate or degrade those states. Filter selection, locale switching, pagination without an outstanding request, and local menus are not spinner actions.
- [ ] Pending controls expose appropriate disabled/busy state to assistive technology, and progress text/spinner does not replace a clear localized action label. Respect reduced-motion preferences for any new animation.
- [ ] Compare changed screens in both languages and relevant wide/narrow layouts against DESIGN.md and linked prototypes. Verify pending, success, and failure states and that rapid repeated activation produces only one in-flight action.
- [ ] Run the repository checks required by AGENTS.md; report pre-existing lint or skipped integration-test conditions separately. No database, dependency, Docker, or workspace change is expected.

## Comments

- 2026-11-04: Scope was split from Ticket 18. Login submission spinner and authentication lock remain in Ticket 18; this P1 ticket covers remaining request actions. Ticket 18 is the dependency because its login flow must be settled before applying the shared pending-state review.
