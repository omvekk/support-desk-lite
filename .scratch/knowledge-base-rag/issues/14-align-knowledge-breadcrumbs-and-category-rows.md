# 14: Align knowledge breadcrumbs and category rows with ticket patterns

**What to build:** Knowledge pages inherit the workspace top bar with a real hierarchical breadcrumb whose parent levels are clickable. The category-management list drops its single outer card, and each category row gains the same card border/hover treatment as an article-list row.

**Priority:** P1

**Blocked by:** None. Builds on the delivered knowledge pages and the shared workspace shell.

**Status:** done

**Source:** User-requested UI alignment on 2026-11-17; [staff knowledge experience](../spec.md#staff-knowledge-experience), [DESIGN.md](../../../DESIGN.md), and the existing ticket detail breadcrumb.

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and [authorization ADR](../../../docs/adr/0002-api-local-casl-authorization.md). Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** [Knowledge list](../../../prototypes/knowledge-list.html), [article](../../../prototypes/knowledge-article.html), [editor](../../../prototypes/knowledge-editor.html), and [category management](../../../prototypes/knowledge-categories.html), with `app.css`, `app.js`, `i18n.js`, and `knowledge.css`. The prototype does not define a real hierarchical breadcrumb; follow the workspace shell and ticket-detail breadcrumb treatment. Keep the existing Tailwind/shadcn tokens and compare both languages and wide/narrow viewports.

**Existing API and implementation impact:** No API, contract, query, authorization, or database change. The breadcrumb reads the existing article-detail query cache and article title; the category list keeps its existing rows and actions.

- [x] Add a feature-owned knowledge breadcrumb to the workspace shell slot on the article list, article read, article edit, new-article, and category-management pages. Render `Knowledge / Articles`, `Knowledge / Categories`, `Knowledge / Articles / <title>`, `Knowledge / Articles / <title> / Edit article`, and `Knowledge / Articles / New article` as appropriate.
- [x] Make every parent level clickable: Knowledge opens the article list, Articles opens the list, and the article title on the edit page opens the article read page. Mark only the current page with `aria-current="page"`, keep the existing breadcrumb accessibility label/separators, and truncate long titles without breaking the top bar.
- [x] Remove the single outer card/border/shadow around the category-management panel. Keep the add form, feedback, list, and hint on the page surface.
- [x] Give each category row the same card treatment as an article-list row: 14px radius, card background, border, shadow, 3.5 vertical padding, and `hover:border-input` transition; keep row actions and the mobile single-column layout usable.
- [x] Update `DESIGN.md` and the knowledge spec follow-up record. Verify with `lint`, `typecheck`, `test`, `build`, and one focused browser journey covering breadcrumb parent links and category actions. Record actual results without repeating the full E2E/AI matrix.

## Comments

- Published on 2026-11-17 at the user's request. The existing top-bar "Knowledge" span was a placeholder, not a real breadcrumb; this ticket replaces it with clickable hierarchy and polishes the category list.
- **Implementation (ticket/14-knowledge-navigation):** Added `features/knowledge/components/knowledge-breadcrumb.tsx` and passed it into the workspace shell on all knowledge pages. Breadcrumbs resolve article titles from the existing detail query cache and expose clickable Knowledge/Articles/title parents, with `aria-current` only on the current page. Both the current title and the editable title link use Tailwind truncation utilities (`min-w-0 max-w-[48ch] overflow-hidden text-ellipsis whitespace-nowrap`) for single-line ellipsis. Category management no longer wraps the panel in an outer card; each category row now uses the article-row card treatment and `hover:border-input`. No API, contract, authorization, or database change.
- **Verification:** `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build`, and `playwright test e2e/knowledge-navigation.spec.ts e2e/knowledge-publication-state.spec.ts` passed (2 focused journeys). The navigation journey checks list/edit/read/categories breadcrumbs, parent links, current-page semantics, and back navigation. The filter journey creates a 120-character title and asserts no horizontal overflow at 420px on the edit-page breadcrumb, covering the long-title regression.
