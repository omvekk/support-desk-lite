# 06: Complete knowledge UI compliance and shell regression checks

**What to build:** Targeted compliance fixes for knowledge controls, keeping already-compliant Tailwind layouts and all recently adjusted knowledge screens intact.

**Priority:** P0

**Blocked by:** [03: Login and shells](03-login-shell-and-boundaries.md). Read 01/02 baseline and Tabs/shared-UI records.

**Status:** ready-for-agent

**Source:** [Full Spec](../spec.md), [knowledge Spec](../../knowledge-base-rag/spec.md), and knowledge Tickets [12](../../knowledge-base-rag/issues/12-article-publication-state-filter.md), [13](../../knowledge-base-rag/issues/13-swap-knowledge-list-filter-controls.md), [14](../../knowledge-base-rag/issues/14-align-knowledge-breadcrumbs-and-category-rows.md) and relevant earlier article/editor/category delivery records.

**Required reading:** Full effort Spec and linked engineering/product/design context, predecessor completion records, all affected knowledge modules, and actual knowledge prototype HTML/shared resources from the knowledge map. Current-page baseline, including delivered follow-ups absent from prototypes, governs visual acceptance.

## Acceptance criteria

- [ ] Use audit.md to migrate only noncompliant components/styles; explicitly mark existing compliant Tailwind surfaces as retained with evidence. Include list/read/new/edit/categories, route loading/error views, and Markdown preview/content semantics.
- [ ] Replace editor Edit/Preview handwritten tabs with shared shadcn Tabs. Preserve unsaved form input, local-only preview, explicit save, save feedback/conflict retention, leave warnings, and publish-only-saved semantics. Standard keyboard/focus behavior must not cause data loss or unintended save/publish.
- [ ] Review raw ordinary buttons/filter controls and adopt appropriate shadcn components. Preserve Admin publication filter as three aria-pressed actions below the toolbar, category dropdown before search, persistent reset with current disabled/reset semantics, and Agent visibility restrictions. Do not blindly turn the publication filter into a navigation tablist.
- [ ] Preserve the current hierarchical breadcrumbs, long-title truncation, individual category card rows, permissions, publication/indexing feedback, locale/URL/filter retention, full/read-only behavior, content sanitization, and knowledge API/query/form boundaries. No changes to already-compliant Markdown styling just to force a rewrite.
- [ ] Compare before/after for Agent/Admin authorized variants, zh-CN/en, wide/narrow/current breakpoints, list empty/error/loading, editor tab/save/conflict states, long content/breadcrumbs, category actions, and shell navigation/drawer. Record missing pre-existing localization separately.
- [ ] Run four root checks and focused existing knowledge navigation/publication-state/categories/publish-index browser journeys as applicable. No live Embedding/RAG provider verification is required for UI migration. Coordinate any shared-file changes with Tickets 04/05; do not run isolated-database tests concurrently against their test services.
- [ ] Retain durable evidence, update every owned audit row, and append actual results and gaps under Comments.

## Comments

- Published on 2026-11-17. Existing knowledge layouts are mostly Tailwind; this ticket is a control audit and targeted migration, not a visual rebuild.
