# 04: Migrate Customer/Support ticket lists and Overview

**What to build:** Tailwind/shadcn list and Overview views with unchanged data, filtering, responsive layout, and current appearance.

**Priority:** P0

**Blocked by:** [03: Login and shells](03-login-shell-and-boundaries.md). Read 01/02 baseline and shared-select completion records.

**Status:** resolved

**Source:** [Full Spec](../spec.md), existing MVP Tickets [04](../../support-desk-mvp/issues/04-scoped-ticket-lists.md), [15](../../support-desk-mvp/issues/15-overview.md), [16](../../support-desk-mvp/issues/16-combined-filters-and-search.md), and [19](../../support-desk-mvp/issues/19-request-action-feedback.md).

**Required reading:** Full effort Spec and linked engineering, product, and design context, predecessor records, current list/Overview modules and audit. Use [Customer list](../../../prototypes/portal-tickets.html), [staff list](../../../prototypes/desk-tickets.html), and [Overview](../../../prototypes/desk-overview.html) for current HTML references. The captured application remains the baseline for the original migration.

## Acceptance criteria

- [x] Migrate ticket-list.css and support-overview.css consumers to Tailwind and ordinary shadcn controls, including table/cards, badges, filters, pagination, empty/error/loading, retry, selected/disabled/pending states. Remove both CSS files and imports after all consumers migrate.
- [x] Use Ticket 02's select treatment; remove list import of ticket-select.css while keeping the file for detail until Ticket 05. Coordinate shared variant changes with other consumers rather than altering them incidentally.
- [x] Preserve Customer/Agent/Admin scope, current columns/row links/counts, filter state, debounce/reset, pagination, result/count snapshots during loading/error, native Intl output, locale preservation, and Overview navigation. Do not modify requests, cache keys, hooks, or business filters for styling convenience.
- [x] Retain current breakpoint behavior and container-limited table scrolling, long-title readability, English wrapping, state/priority labels, and no page-wide overflow introduced by migration.
- [x] Record before/after evidence for all authorized list variants and Agent/Admin Overview, zh-CN/en, wide/narrow and changed breakpoints, relevant empty/loading/error/retry/pagination states, and read-only behavior. Explain evidence reuse and existing defects.
- [x] Run all four root checks and focused list/columns/reset/filter-layout/Overview/request-feedback browser regressions. Use actual existing test files; add behavioral coverage only for uncovered migration risk. Update audit.md and append commands/results/evidence under Comments.

## Comments

- Published on 2026-11-17. This migration does not promote Overview scope or add reports/features.

## Completion comments (pre-work notes from Ticket 03)

- **Already migrated in Ticket 03, do not redo:** `features/tickets/components/list/ticket-list-workspace.tsx` no longer carries a legacy `.workspace-primary-link`/`.portal-head` dependency on `authenticated-workspace.css` (that file is deleted). The customer "New ticket" link is now a static Tailwind string with `ml-auto … bg-primary … hover:bg-primary-hover`, and the heading wrapper has the shell's `mb-5 flex flex-wrap items-end gap-3.5` layout utilities. `ticket-create-workspace.tsx`'s `.portal-sub` paragraph likewise already has `mt-[5px] text-[14px] text-muted`. Keep these when migrating `ticket-list.css`; the remaining `.ticket-list-heading .workspace-primary-link` rule currently re-colors the link to ink and must be reproduced (ink background, ink-2 hover) when that stylesheet is removed.
- Customer portal before/after evidence from Ticket 03 (`.scratch/web-style-system/evidence/ticket-03/after/portal-tickets__*`) is 0-diff against the frozen baseline; it can be reused as the shell smoke reference, but Ticket 04 still owns the list table/cards/filter/pagination evidence.

## Completion comments

- **Implementation (branch `style/04-lists`, worktree `style-04-lists`, base `d616126`):** `ticket-list.css` (755) and `support-overview.css` (495) are **deleted — 1,250 CSS lines** — with both imports removed. All `list/` components and `support-overview-workspace.tsx` now use static Tailwind utility strings plus the existing `Button`/`Input`/`Select`/`Badge`/`Table`/`Card` primitives. `.ticket-list-*` / `.support-overview-*` class hooks are retained for the existing browser journeys; no query, request, cache key, filter/debounce/reset/pagination, permission, scope or Intl code changed. `ticket-select.css` is no longer imported by the list (all three list selects use Ticket 02's `SelectTrigger variant="field"`) but the file stays for Ticket 05.
- **Static classes:** the six runtime template strings in this slice (`support-overview-count--${status}`, `status--${status}`, `priority--${priority}`, and the list's status/avatar/priority) are now explicit `Record<…, string>` maps. No `bg-${…}`-style concatenation remains. `!` is used only where the old rendering requires it: list chip `text-[12.5px]!`, list retry `text-[12px]!`, overview retry `text-[12.5px]! font-medium!`, search input `text-[13px]!` and `focus:outline-none!` (the unlayered `button,input{font:inherit}` / `input:focus-visible` globals outrank layered utilities).
- **Fidelity:** 31 before/after pairs, **31 pixel-identical** (tolerance 0 through `png-diff.mjs`) on the final merged commit; an intermediate single-ticket build showed 2 subpixel AA pixels at the focused search input's ring corner (composed Tailwind ring vs the old single `box-shadow`), which disappeared when the merged tree was re-captured. No broad tolerance was used; three real drifts found by review were fixed: (1) the search control had lost the old `display:grid; gap:4px`, shifting the whole desk list 5px; (2) `bg-clip-padding` from `Button` changed every rounded button/chip corner (fixed with explicit `bg-clip-border`); (3) overview `in_progress` badges were `--accent` instead of the baseline `--accent-ink`, and the overview error copy had lost its red. Footer/pagination/empty-button line heights were also aligned to the inherited values to remove 1px text shifts.
- **New exact-value tokens (`globals.css`, documented in `audit.md` §14.3):** `amber-deep`, `surface-raised`, `surface-hover`, `separator-muted`, `ink-faint`, `ink-disabled`, `priority-low`, four avatar colors, `status-open/resolved/closed` soft+line pairs, and `elevation-3` (`shadow-3`); plus the missing `--color-line-soft`, `--color-accent-soft`, `--color-accent-line` mappings. All are the values that rendered before the migration; no other page changes color.
- **Breakpoints/overflow:** the old inclusive `max-width` queries for 1120 (Overview counts), 820 and 620 are reproduced with `[@media(max-width:Npx)]:` variants; the list keeps its `:lang(en)` 1093px min-width and fixed column percentages. Table scrolling stays inside the card and page-level `scrollWidth` remains within 390/619/820/821 probes. `bg-clip-border` and per-context line heights were the only non-obvious rendering details.
- **Evidence:** `.scratch/web-style-system/evidence/ticket-04/after/` — **51 PNGs + manifest (4.61 MiB)** from `apps/web/e2e/evidence/capture-ticket-04.spec.ts` (new; does not touch `capture.spec.ts`). Covers portal/desk lists and Overview zh/en × 1440×1000/390×844, list loading/empty/error/retried, Overview loading/error/retried, read-only list, both pagination pages, and ±1px probes at 1241/1240/1239, 1121/1120/1119, 1025/1024/1023, 821/820/819, 621/620/619. 20 files are new states without a before counterpart (extra probes, read-only, pagination); no before image was re-baselined.
- **Checks** (repo root, Node v26.13.1 / pnpm 12.15.0, isolated services up):
  - `corepack pnpm lint` — 0 errors / 15 warnings (pre-existing only).
  - `corepack pnpm typecheck` — 7/7 tasks successful.
  - `corepack pnpm test` — contracts 33, web 55, api 142 passed; 19 integration files skipped by design without `TEST_DATABASE_URL`.
  - `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm exec turbo run build --force` — 4/4 tasks successful.
  - `flock … playwright test e2e/ticket-list.spec.ts e2e/ticket-list-columns.spec.ts e2e/ticket-list-filter-layout.spec.ts e2e/ticket-list-reset.spec.ts e2e/support-overview.spec.ts e2e/request-action-feedback.spec.ts` — **12/12 passed (3.1 min)**, including filter-chip position stability (`shiftDuringLoad: 0`), fixed column boundaries, debounce/reset semantics, and bilingual Overview/read-only navigation.
- **Gaps:** Overview has no approved HTML prototype, so the frozen production capture remains its baseline; loading/empty/error states are only captured in zh-CN wide (same as baseline); hover/focus frames are not separately screenshotted (search focus is asserted by `ticket-list.spec.ts`); the 1240/1120/1024 list probes intentionally pin unchanged shell/table behaviour, including the known 1024px grid/drawer defect; pagination evidence creates five fictional tickets at the end of the capture and the next browser run reseeds.
