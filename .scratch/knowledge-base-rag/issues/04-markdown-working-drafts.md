# 04: Create and safely save Markdown Working Drafts

**What to build:** Admin can create, reopen, edit, preview, and manually save Knowledge Article drafts while preserving unsaved work on errors or stale-editor conflicts; draft content is inaccessible to other roles.

**Priority:** P0

**Blocked by:** [03: Manage Knowledge Categories as Admin](03-knowledge-category-management.md).

**Status:** done

**Source:** [Article model/editing/publication](../spec.md#article-model-editing-and-publication), [Authoring](../spec.md#authoring), and [category/editing rules](../spec.md#confirmed-category-and-editing-behavior--q29q30).

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read blockers' completion comments before starting. Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** [Editor](../../../prototypes/knowledge-editor.html), [save failure](../../../prototypes/knowledge-editor.html?state=savefail), [conflict](../../../prototypes/knowledge-editor.html?state=conflict), and [Admin knowledge list](../../../prototypes/knowledge-list.html). Inspect shared resources and compare the editor in both UI languages and representative wide/narrow states.

**Existing baseline:** Existing API-owned identity/authorization and account-scoped Web query/form conventions; blockers supply category management.

- [x] Persist article identity, saved working title/Markdown/body category/visibility, publication metadata needed by later slices, and a minimal business edit version. Reopen saved drafts through a role-shaped typed API and the Admin article list/editor.
- [x] Use plain Markdown input and Edit/Preview tabs with safe rendering and raw HTML disabled. Preview and UI language changes preserve unsaved values and never save or call providers.
- [x] Save only on explicit action, show unsaved/saving/saved feedback, preserve entered content on validation/transport/conflict failure, and warn before leaving with unsaved changes. Add no autosave, history, rich editor platform, or cross-device unsaved recovery.
- [x] Reject a stale save with a conflict using the version associated with the form's loaded/saved baseline. Refetches must not silently give an old dirty form a newer expected version.
- [x] Connect real draft-category references to 03: deleting a referenced category conflicts without orphaning or moving the draft. Keep category and article changes transactional/conditional where needed.
- [x] Enforce Admin-only draft reading/writing, Disabled accounts, and read-only mode at API/query/response boundaries; Agent/Customer cannot fetch or count hidden draft content.
- [x] Verify one save/reopen/preview flow, a representative stale-save or failed-save preservation case, and the actual category-reference/role boundaries at the appropriate layer. Use real PostgreSQL for relational/conflict behavior and avoid duplicating unrelated MVP matrices.
- [x] Publication and indexing are delivered in 05/06; introduce no fake production publication success. Follow the full Spec, approved UI comparison, required checks, and schema generation for actual changes.

## Comments

- Published from the user-approved 11-ticket breakdown. Implementation has not started; publication does not execute this ticket.

- **Implementation (ticket/04-markdown-drafts):** See merge commit on `feature/knowledge-base-rag`. `knowledge_article` migration, article draft CRUD API (`GET/POST /api/v1/knowledge/articles`, `GET`, `PATCH .../draft`), `editVersion` 409 conflicts, category `referenceCount`/delete guard via draft FKs, Admin list+editor with Edit/Preview (`react-markdown` + `rehype-sanitize`). Tests: `knowledge-articles.integration.test.ts`. Verified: lint, typecheck, build; API tests (pgvector integration remains env-dependent on shared test Postgres). No publish/index.
