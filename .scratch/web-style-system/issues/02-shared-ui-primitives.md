# 02: Prepare shared shadcn primitives and semantic Tailwind treatments

**What to build:** The small set of shared UI capabilities needed by actual migration consumers, preserving the existing product appearance.

**Priority:** P0

**Blocked by:** [01: Audit and baseline](01-audit-and-baseline.md).

**Status:** ready-for-agent

**Source:** [Full Spec](../spec.md), Implementation rules and Verification and completion; Ticket 01 audit/baseline and completion record.

**Required reading:** Full effort Spec and all engineering/product/design sources linked there; current `components/ui`, `components.json`, `globals.css`, select CSS consumers, both confirmation-dialog implementations/callers, and both tab interfaces. Read the source prototype maps/shared assets for visual context; use Ticket 01's current-page baseline for parity.

## Acceptance criteria

- [ ] Audit existing Button/Input/Textarea/Select/Badge/Card/Table and their CSS overrides. Reuse them; add focused variants only for demonstrated common treatments. Avoid changes to default appearance that unexpectedly alter compliant knowledge pages.
- [ ] Add missing Dialog and Tabs primitives using the configured shadcn Base UI approach. Verify actual focus/keyboard/open-close contracts with a meaningful browser check when consumers land; do not introduce a new UI library or copy generic default visuals over current product styles.
- [ ] Provide a concrete Tailwind-based shared select treatment for list/detail consumers, preserving trigger/content/hover/focus/disabled states and current dimensions. Keep legacy ticket-select.css until both owners migrate; Ticket 05 deletes it last.
- [ ] Review globals.css and token needs from the audit. Preserve theme/base and justified shared spinner/reduced-motion rules. Add only mappings needed for current appearance; record retained CSS reasons in audit.md. No business selectors or @apply layer added.
- [ ] Ensure static utility discovery, strict types, existing composition conventions, and no premature shared package/factory. Do not migrate feature consumers assigned to Tickets 03–06 in this slice.
- [ ] Compare existing shared-component consumers to before evidence in both languages and wide/narrow layouts if any existing primitive default changes. Preserve reviewer-accessible after evidence and record the affected consumer map.
- [ ] Run the four root checks required by the full Spec. Document exact results, dependency changes if any, and audit updates under Comments. Any new dependency or production dependency change triggers applicable lockfile/compatibility/image checks from AGENTS.md.

## Comments

- Published on 2026-11-17. Ticket 01 must finish before altering shared primitives or global rules.
