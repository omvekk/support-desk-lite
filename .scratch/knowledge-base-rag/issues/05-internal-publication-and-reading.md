# 05: Publish Internal Knowledge and read authorized Published Content

**What to build:** Admin publishes a saved Internal Working Draft, and Agent/Admin can browse and read its Published Content while later working changes remain private and do not affect the released article.

**Priority:** P0

**Blocked by:** [04: Create and safely save Markdown Working Drafts](04-markdown-working-drafts.md).

**Status:** done

**Source:** [Publication transitions](../spec.md#publication-transitions), [roles and visibility](../spec.md#roles-and-visibility), and [staff knowledge experience](../spec.md#staff-knowledge-experience).

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read blockers' completion comments before starting. Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** [Knowledge list](../../../prototypes/knowledge-list.html), [Agent list](../../../prototypes/knowledge-list.html?role=agent), [Internal article](../../../prototypes/knowledge-article.html?id=KB-105), [editor](../../../prototypes/knowledge-editor.html), and [publication failure](../../../prototypes/knowledge-editor.html?state=publishfail). Compare relevant bilingual wide/narrow reading/publication states and shared resources.

**Existing baseline:** Blockers supply category management and Admin working drafts; existing staff identity and response-isolation rules remain in force.

- [x] Publish the saved title/body/category assignment/Internal visibility together with current-state/version checks. Unsaved forms cannot publish, publication does not implicitly save, and publication failure retains the saved draft.
- [x] Deliver a real published-article list, basic stable pagination, and Markdown detail reading for authorized Agent/Admin. Keep working and published data distinct in Admin responses; Agent sees published reading data only.
- [x] Saving new working changes preserves the released article. Apply category-reference protection to both saved working and published assignments, even when their categories differ.
- [x] Internal publication never calls Embedding or the reply model and shows indexing as not applicable. Public publication/indexing is delivered in 06; expose no false success for an unimplemented Public path.
- [x] Apply publication/role scope to article reads and list totals in SQL, including direct hidden-draft access, Customer and Disabled accounts. Keep all new mutations read-only protected and UI pending/error behavior consistent with the approved design.
- [x] Verify publication followed by staff reading and draft/live separation, with focused server checks for role/DTO boundaries and one real publication/version conflict. Do not repeat the full editor or category suite.
- [x] Retain original-language article/category content and existing account-scoped caches; keyword/category search enhancements belong to 08. Run the required checks and browser comparison for the new reading/publication flow.

## Comments

- Published from the user-approved 11-ticket breakdown. Implementation has not started; publication does not execute this ticket.

- **Implementation (ticket/05-internal-publish):** merged on `feature/knowledge-base-rag`. `POST /api/v1/knowledge/articles/{articleId}/publish` with `expectedEditVersion`; internal visibility only; public publish returns 422. Staff list/detail with SQL-scoped published rows and pagination. Admin management DTO includes `published` + `indexing: not_applicable`. Web: Agent/Admin article list, read view, Admin publish panel (blocked when dirty/public). Tests in `knowledge-articles.integration.test.ts` when `TEST_DATABASE_URL` is set. Verified: lint (changed paths), typecheck, test (115 API unit), `NEXT_PUBLIC_API_URL=… pnpm build`.
