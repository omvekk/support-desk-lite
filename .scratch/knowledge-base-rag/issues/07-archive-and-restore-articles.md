# 07: Archive Knowledge Articles and restore them as Working Drafts

**What to build:** Admin can stop an article's normal reading and future retrieval immediately, inspect it privately while archived, and restore it as a Draft that must be explicitly republished.

**Priority:** P0

**Blocked by:** [06: Publish Public Knowledge with asynchronous indexing and failed-index retry](06-public-publication-and-indexing.md).

**Status:** done

**Source:** [Publication transitions](../spec.md#publication-transitions), [roles and visibility](../spec.md#roles-and-visibility), and [retrieval-time consistency](../spec.md#retrieval-time-consistency--explicit-product-decision).

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read blockers' completion comments before starting. Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** [Archived article](../../../prototypes/knowledge-article.html?id=KB-090), [Admin list](../../../prototypes/knowledge-list.html), [Agent list](../../../prototypes/knowledge-list.html?role=agent), and [editor](../../../prototypes/knowledge-editor.html). Follow the approved presentation and use real business state instead of prototype IDs.

**Existing baseline:** Blockers supply current Public indexing and staff reading; 04/05 establish all draft/published category references.

- [x] Archive with current Admin/account/state/version checks; transactionally remove ordinary list/detail and subsequent RAG eligibility without waiting for a background deletion job.
- [x] Allow only Admin archived inspection and restoration to the retained Working Draft. Restoration alone never publishes, indexes, or reactivates an old Chunk set; explicit publication reuses the normal flow.
- [x] Preserve category-reference protection for archived content and reject stale archive/restore requests without overwriting saved work. Add no permanent deletion, recycle bin, rollback, or revision-history UI.
- [x] Keep obsolete in-flight index jobs from restoring archived content. Do not introduce knowledge revalidation or revocation for AI attempts that already retrieved their Chunks, or change already saved suggestions.
- [x] Apply read-only restrictions and role-shaped query/count/detail responses on the server; show clear action progress, error, restricted, and restored-draft feedback with existing UI conventions.
- [x] Verify one archive/restricted-read/restore/republish path and a targeted obsolete-index or stale-action case in real database/queue coverage, extending rather than duplicating 06. Compare approved affected states without a full cross-role/browser permutation matrix.

## Comments

- Published from the user-approved 11-ticket breakdown. Implementation has not started; publication does not execute this ticket.
- **Implementation (ticket/07-archive-restore):** `POST .../archive` and `POST .../restore` with `expectedEditVersion`; transactional chunk deletion on archive; draft save blocked when archived (403). OpenAPI inventory +8/+27 ops. Web Admin editor: read-only archived view, archive/restore actions and i18n. Integration: `knowledge-archive.integration.test.ts` (requires `TEST_DATABASE_URL` + `TEST_REDIS_URL`, extends 06 patterns). Verified: typecheck, API test 118, build with `NEXT_PUBLIC_API_URL`.
