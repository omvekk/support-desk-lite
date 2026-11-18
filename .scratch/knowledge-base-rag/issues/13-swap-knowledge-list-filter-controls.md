# 13: Swap knowledge-list filter controls and add a persistent reset

**What to build:** The knowledge list uses a category dropdown before the search field because categories can grow, and shows the three Admin publication states as a compact button group below the toolbar. A persistent Reset control clears the active filters.

**Priority:** P1

**Blocked by:** [12: Filter knowledge articles by publication state](12-article-publication-state-filter.md). Ticket 12 is done; its filtering semantics remain in force and this ticket changes the control shapes and placement.

**Status:** done

**Source:** User-requested design adjustment on 2026-11-17; [publication-state filter follow-up](../spec.md#publication-state-filter-follow-up--2026-11-17), [staff knowledge experience](../spec.md#staff-knowledge-experience), and [DESIGN.md](../../../DESIGN.md).

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md#知识文章列表状态筛选ticket-12), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and [authorization ADR](../../../docs/adr/0002-api-local-casl-authorization.md). Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** [Knowledge list](../../../prototypes/knowledge-list.html), [Agent view](../../../prototypes/knowledge-list.html?role=agent), `app.css`, `app.js`, `i18n.js`, `knowledge.css`, and `knowledge.js`. The existing HTML has category tag buttons and no state or reset control; Ticket 13 explicitly supersedes the category-chip shape and adds the state button group and Reset action. Keep the remaining Tailwind/shadcn layout, and compare both languages and wide/narrow viewports.

**Existing API and implementation impact:** No endpoint, contract, query-parameter, or database change. `categoryId` and `publicationState` keep their Ticket 12 semantics, including Admin-only Draft/Archived access, Published content projection, pagination, and account-scoped query keys. The change is confined to `apps/web/src/features/knowledge/` and the list labels.

- [x] Replace the category tag buttons with one accessible category dropdown before the search field, including an All categories option and the existing category labels/counts. Agent and Admin both see it; no new endpoint or category write is introduced.
- [x] Render the Admin-only publication-state control as a three-button group below the toolbar in the exact order Published / 已发布, Draft / 草稿, Archived / 已归档, defaulting to Published with no All option. Keep keyboard operation, visible focus, `aria-pressed`, wrapping, and localized labels.
- [x] Add a persistent Reset button to the toolbar, visually matching the ticket-list Reset (`variant="outline"`, same border/background/radius/height). It restores Published, clears keyword/category, returns to page 1, cancels pending search debounce, and is disabled when there is nothing to reset. Preserve filters across locale changes/refetches/read errors.
- [x] Keep loading, no-results, state-only empty, error, pagination, and article navigation behavior from Ticket 12. Do not change API requests, cache keys, authorization, indexing, or read-only Demo behavior.
- [x] Update the focused browser journey for the category dropdown, state button group, persistent Reset, Chinese/English preservation, and wide/narrow order. Run `lint`, `typecheck`, `test`, `build`, and the focused journey; record actual results without repeating the full E2E/AI matrix.

## Comments

- Published on 2026-11-17 at the user's request. Ticket 12's filtering semantics are retained; only the control shapes, placement, and Reset affordance change.
- **Implementation (ticket/13-filter-controls):** The knowledge-list toolbar now starts with an accessible category dropdown (All categories plus the existing categories and counts), followed by search and a persistent Reset button styled like the ticket-list Reset (`variant="outline"`, same border/background/radius/height, no icon). The category trigger uses the ticket-list select treatment, including a surface background, 15px text and a darkening border on hover rather than a tinted hover background. Admin sees the three publication states as `aria-pressed` buttons below the toolbar; Agent sees only search/category/Reset. Reset restores Published, clears keyword/category/page, and is disabled when nothing can be reset. No API, contracts, query-key, authorization, or database change.
- **Verification:** `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test` and `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` passed. `playwright test e2e/knowledge-publication-state.spec.ts` passed (category dropdown, state button order/default/selection, persistent Reset, zh-CN preservation, 420px category-before-search and state-below-toolbar order, no horizontal overflow, Agent without state buttons).
