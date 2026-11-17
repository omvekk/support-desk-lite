# 04: Migrate Customer/Support ticket lists and Overview

**What to build:** Tailwind/shadcn list and Overview views with unchanged data, filtering, responsive layout, and current appearance.

**Priority:** P0

**Blocked by:** [03: Login and shells](03-login-shell-and-boundaries.md). Read 01/02 baseline and shared-select completion records.

**Status:** ready-for-agent

**Source:** [Full Spec](../spec.md), existing MVP Tickets [04](../../support-desk-mvp/issues/04-scoped-ticket-lists.md), [15](../../support-desk-mvp/issues/15-overview.md), [16](../../support-desk-mvp/issues/16-combined-filters-and-search.md), and [19](../../support-desk-mvp/issues/19-request-action-feedback.md).

**Required reading:** Full effort Spec and linked engineering/product/design context, predecessor records, current list/Overview feature modules and audit. Inspect portal-tickets.html and desk-tickets.html with shared resources. Overview has no dedicated approved HTML; the captured current Overview is its visual baseline.

## Acceptance criteria

- [ ] Migrate ticket-list.css and support-overview.css consumers to Tailwind and ordinary shadcn controls, including table/cards, badges, filters, pagination, empty/error/loading, retry, selected/disabled/pending states. Remove both CSS files and imports after all consumers migrate.
- [ ] Use Ticket 02's select treatment; remove list import of ticket-select.css while keeping the file for detail until Ticket 05. Coordinate shared variant changes with other consumers rather than altering them incidentally.
- [ ] Preserve Customer/Agent/Admin scope, current columns/row links/counts, filter state, debounce/reset, pagination, result/count snapshots during loading/error, native Intl output, locale preservation, and Overview navigation. Do not modify requests, cache keys, hooks, or business filters for styling convenience.
- [ ] Retain current breakpoint behavior and container-limited table scrolling, long-title readability, English wrapping, state/priority labels, and no page-wide overflow introduced by migration.
- [ ] Record before/after evidence for all authorized list variants and Agent/Admin Overview, zh-CN/en, wide/narrow and changed breakpoints, relevant empty/loading/error/retry/pagination states, and read-only behavior. Explain evidence reuse and existing defects.
- [ ] Run all four root checks and focused list/columns/reset/filter-layout/Overview/request-feedback browser regressions. Use actual existing test files; add behavioral coverage only for uncovered migration risk. Update audit.md and append commands/results/evidence under Comments.

## Comments

- Published on 2026-11-17. This migration does not promote Overview scope or add reports/features.

## Completion comments (pre-work notes from Ticket 03)

- **Already migrated in Ticket 03, do not redo:** `features/tickets/components/list/ticket-list-workspace.tsx` no longer carries a legacy `.workspace-primary-link`/`.portal-head` dependency on `authenticated-workspace.css` (that file is deleted). The customer "New ticket" link is now a static Tailwind string with `ml-auto … bg-primary … hover:bg-primary-hover`, and the heading wrapper has the shell's `mb-5 flex flex-wrap items-end gap-3.5` layout utilities. `ticket-create-workspace.tsx`'s `.portal-sub` paragraph likewise already has `mt-[5px] text-[14px] text-muted`. Keep these when migrating `ticket-list.css`; the remaining `.ticket-list-heading .workspace-primary-link` rule currently re-colors the link to ink and must be reproduced (ink background, ink-2 hover) when that stylesheet is removed.
- Customer portal before/after evidence from Ticket 03 (`.scratch/web-style-system/evidence/ticket-03/after/portal-tickets__*`) is 0-diff against the frozen baseline; it can be reused as the shell smoke reference, but Ticket 04 still owns the list table/cards/filter/pagination evidence.
