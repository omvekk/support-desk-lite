# 07: Close the integrated audit and prepare independent final review

**What to build:** A verified complete migration and a durable evidence package for the user's later independent final review.

**Priority:** P0

**Blocked by:** [05: Ticket workflows](05-ticket-workflows.md) and [06: Knowledge controls](06-knowledge-controls.md). Read all predecessor completion records and verification gaps, not just their status fields.

**Status:** ready-for-agent

**Source:** [Full Spec](../spec.md), all acceptance criteria and the user's explicit request for a later final review by the planning agent.

**Required reading:** Full effort Spec and linked engineering/product/design context; audit.md, immutable baseline.md, all before/after artifacts; Tickets 01–06 completion records, diffs, and check results. Read source prototype maps for context without reverting current-page design.

## Acceptance criteria

- [ ] Re-audit all production source and routes for business CSS imports, relocated/renamed CSS, CSS modules/in-JS/embedded styles, excessive @apply or descendant-selector replacements, repeated semantic literals, missing shared primitives, and unsupported dynamic class construction. Verify all seven migrated stylesheets and unused starter.css are gone.
- [ ] Finalize audit.md with migrate/retain/remove disposition, actual consumer implementation, owner, reason for every retained custom rule/control, and before/after evidence. No route/component family or exception may remain silently unassigned.
- [ ] Browser-check integrated current-page parity against the original Ticket 01 baseline across the route/role/language/viewport/mode/state matrix. Review layout and changed breakpoint edges, overlays/portals, focus, overflow, English/long content, and shared-shell effects on already-compliant knowledge pages. Record individual differences and fixes without rebaselining.
- [ ] Verify cross-slice journeys: role login/navigation/logout; Customer creation/list/detail/closure; staff filtering/detail/reply/note/AI draft insertion; locale changes with unsent input; Admin knowledge authoring/preview and Agent reading; public read-only visibility and blocked writes. Use existing deterministic tests and isolated services; do not expand into live provider or backend business-rule reimplementation.
- [ ] Fix migration-introduced regressions and rerun affected checks. Run the four root checks at the final integrated revision, followed by focused browser regressions under the environment contract. Record failures/skips/gaps truthfully and applicable dependency/image verification if implementation introduced those changes.
- [ ] Produce `../review.md` containing exact baseline/head revisions, requirement-to-diff/ticket mapping, final CSS/primitive audit, reproducible scenario/environment details, durable evidence index, check commands/results, existing defects, justified exceptions, and any unresolved risks or verification gaps.
- [ ] Preserve all review evidence for the subsequent reviewer. Do not delete original screenshots, report a pending check as passed, or claim that the independent final review has happened. Unresolved migration regressions/missing baseline coverage prevent an unconditional completion claim.

## Comments

- Published on 2026-11-17. This ticket prepares the implementation handoff; the user will request the independent final review separately.
