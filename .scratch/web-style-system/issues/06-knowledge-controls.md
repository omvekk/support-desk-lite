# 06: Complete knowledge UI compliance and shell regression checks

**What to build:** Targeted compliance fixes for knowledge controls, keeping already-compliant Tailwind layouts and all recently adjusted knowledge screens intact.

**Priority:** P0

**Blocked by:** [03: Login and shells](03-login-shell-and-boundaries.md). Read 01/02 baseline and Tabs/shared-UI records.

**Status:** resolved

**Source:** [Full Spec](../spec.md), [knowledge Spec](../../knowledge-base-rag/spec.md), and knowledge Tickets [12](../../knowledge-base-rag/issues/12-article-publication-state-filter.md), [13](../../knowledge-base-rag/issues/13-swap-knowledge-list-filter-controls.md), [14](../../knowledge-base-rag/issues/14-align-knowledge-breadcrumbs-and-category-rows.md) and relevant earlier article/editor/category delivery records.

**Required reading:** Full effort Spec and linked engineering/product/design context, predecessor completion records, all affected knowledge modules, and actual knowledge prototype HTML/shared resources from the knowledge map. Current-page baseline, including delivered follow-ups absent from prototypes, governs visual acceptance.

## Acceptance criteria

- [x] Use audit.md to migrate only noncompliant components/styles; explicitly mark existing compliant Tailwind surfaces as retained with evidence. Include list/read/new/edit/categories, route loading/error views, and Markdown preview/content semantics.
- [x] Replace editor Edit/Preview handwritten tabs with shared shadcn Tabs. Preserve unsaved form input, local-only preview, explicit save, save feedback/conflict retention, leave warnings, and publish-only-saved semantics. Standard keyboard/focus behavior must not cause data loss or unintended save/publish.
- [x] Review raw ordinary buttons/filter controls and adopt appropriate shadcn components. Preserve Admin publication filter as three aria-pressed actions below the toolbar, category dropdown before search, persistent reset with current disabled/reset semantics, and Agent visibility restrictions. Do not blindly turn the publication filter into a navigation tablist.
- [x] Preserve the current hierarchical breadcrumbs, long-title truncation, individual category card rows, permissions, publication/indexing feedback, locale/URL/filter retention, full/read-only behavior, content sanitization, and knowledge API/query/form boundaries. No changes to already-compliant Markdown styling just to force a rewrite.
- [x] Compare before/after for Agent/Admin authorized variants, zh-CN/en, wide/narrow/current breakpoints, list empty/error/loading, editor tab/save/conflict states, long content/breadcrumbs, category actions, and shell navigation/drawer. Record missing pre-existing localization separately.
- [x] Run four root checks and focused existing knowledge navigation/publication-state/categories/publish-index browser journeys as applicable. No live Embedding/RAG provider verification is required for UI migration. Coordinate any shared-file changes with Tickets 04/05; do not run isolated-database tests concurrently against their test services.
- [x] Retain durable evidence, update every owned audit row, and append actual results and gaps under Comments.

## Comments

- Published on 2026-11-17. Existing knowledge layouts are mostly Tailwind; this ticket is a control audit and targeted migration, not a visual rebuild.
- **Implementation (ticket/06-knowledge, worktree `style-06-knowledge`, base `d616126`):** Replaced the handwritten Edit/Preview tablist in `knowledge-article-editor-workspace.tsx` with the shared `components/ui/tabs.tsx` (`Tabs` + `TabsList` + `TabsTab variant="segmented"` + two `TabsPanel keepMounted`); the body character counter moved outside `TabsList`. Everything else in the editor/list/read/categories pages is retained: the Admin publication filter stays three native `aria-pressed` action buttons below the toolbar, visibility stays a native radio card group, the category dropdown stays before search, Reset stays persistent with its disabled semantics, and Agent never renders publication-state controls. No Select/Button/Input rewrite, no `globals.css`/token change, no new dependency, and no API/contracts/query/form changes. Rejection reasons for the Button/Tabs/RadioGroup/`Select variant="field"` alternatives are recorded in `audit.md` §13.2.
- **Evidence:** `.scratch/web-style-system/evidence/ticket-06/after/` has 56 PNGs + manifest with SHA-256 (Admin/Agent list/read zh/en 1440/390; Admin new/edit zh/en wide/narrow; Edit/Preview with unsaved input; save success and 409 conflict; Draft/Archived filter and Reset states; long breadcrumbs; categories Admin/forbidden; archived read-only editor; editor 921/920 breakpoint; Desk drawer). All 48 same-named before/after pairs are `differingPixels = 0` (`png-diff.mjs`, tolerance 0); the 8 extra states have no before counterpart.
- **Verification:** `corepack pnpm lint` (0 errors, 15 pre-existing warnings), `typecheck` 7/7, `test` 6/6 (Web 55 tests), `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` 4/4. Focused journeys under `flock` all passed: `knowledge-navigation.spec.ts` 1/1, `knowledge-publication-state.spec.ts` 1/1, `knowledge-categories.spec.ts` 2/2, `knowledge-publish-index.spec.ts` 1/1. `knowledge-rag-*` was not run (no retrieval/Embedding surface touched; live providers not required).
- **Existing test fix:** `knowledge-publish-index.spec.ts` now scopes its body-token assertion to `main article p`; since `b1dd1db` the published title also contains the token, so `getByText(token)` deterministically hit two elements (strict mode). Product behavior and assertions are unchanged.
- **Gaps:** the instant Suspense route fallback was verified by source/container equivalence rather than a dedicated transient screenshot; the knowledge Selects still carry page-level 38px/15px class strings because adopting `variant="field"` would change approved focus/disabled states; root boundaries remain English-only per Ticket 03.
