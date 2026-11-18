# 08: Search and filter authorized Published Content

**What to build:** Agent/Admin can find published Public and Internal articles by literal title/body keywords and one Knowledge Category, with correct scoped pagination, totals and empty/error feedback.

**Priority:** P0

**Blocked by:** [05: Publish Internal Knowledge and read authorized Published Content](05-internal-publication-and-reading.md).

**Status:** done

**Source:** [Staff knowledge experience](../spec.md#staff-knowledge-experience), [roles and visibility](../spec.md#roles-and-visibility), and [proposed HTTP resource surface](../spec.md#proposed-http-resource-surface).

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read blockers' completion comments before starting. Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** [Knowledge list](../../../prototypes/knowledge-list.html), [Agent view](../../../prototypes/knowledge-list.html?role=agent), [loading](../../../prototypes/knowledge-list.html?state=loading), [empty](../../../prototypes/knowledge-list.html?state=empty), and [read error](../../../prototypes/knowledge-list.html?state=error). Use an unmatched keyword for the no-results state; inspect shared resources and representative bilingual wide/narrow layouts.

**Existing baseline:** 05 supplies scoped published list/detail and basic pagination; no vector-index dependency is needed for literal staff search.

- [x] Combine a trimmed bounded keyword with one category and pagination using typed shared query/response contracts, parameterized literal title/body matching, and stable ordering. Escape literal wildcard characters rather than interpreting user input as a search language.
- [x] Search authorized Published Content and apply the same scope/filter to rows and totals. Agent never searches working/archived content; Admin management views must remain explicit and role protected.
- [x] Connect real query keys/cache refresh, search/category/reset/paging controls and clear loading, no-results and error feedback. Preserve search input across applicable refresh/locale changes and isolate cached results by account.
- [x] Keep this a keyword feature: no segmentation, synonyms, cross-language promises, semantic model calls, Internal Embedding, new search service, or public Customer search endpoint.
- [x] Verify a small real-database set combining keyword/category/scope/pagination, including a representative literal-wildcard input and hidden-content exclusion. Use one focused browser search/filter journey where needed; do not repeat general article authorization or every filter permutation.
- [x] Do not gate keyword search on indexing readiness. Keep original-language content, read-only reads, approved prototype comparison, and required repository checks.

## Comments

- Published from the user-approved 11-ticket breakdown. Implementation has not started; publication does not execute this ticket.
- **2026-03-17 (ticket 08):** Added `search` and `categoryId` to `knowledgeArticleListQuerySchema`. Staff listing uses parameterized `ILIKE` on published title/body with shared `escapeLikePattern` (literal `%`, `_`, `\`). Agent always queries published-readable scope; Admin switches to the same published-browse scope when search or category filters are active, otherwise unchanged draft management list. Web list workspace: debounced search, category chips, reset, pagination, scoped totals, empty-search and error retry; React Query keys include account id and request params. Integration test `knowledge-article-search.integration.test.ts` passed against test Postgres on `127.0.0.1:55432`. Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` (with `NEXT_PUBLIC_API_URL`).
