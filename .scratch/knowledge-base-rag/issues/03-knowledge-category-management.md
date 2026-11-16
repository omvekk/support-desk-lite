# 03: Manage Knowledge Categories as Admin

**What to build:** Admin can create, rename, and remove unused Knowledge Categories in the approved workspace management surface; unauthorized users cannot manage categories and public Demo remains read only.

**Priority:** P0

**Blocked by:** None (can start immediately).

**Status:** done

**Source:** [Roles and visibility](../spec.md#roles-and-visibility) and [confirmed category/editing rules](../spec.md#confirmed-category-and-editing-behavior--q29q30).

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read blockers' completion comments before starting. Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** [Category management](../../../prototypes/knowledge-categories.html) and [Agent restriction](../../../prototypes/knowledge-categories.html?role=agent), with the mapped shared resources. Compare the actual management interaction in Chinese/English and representative wide/narrow layouts.

**Existing baseline:** [MVP 02 identity/access](../../support-desk-mvp/issues/02-demo-identity-and-access.md) and API-local CASL conventions.

- [x] Persist single-level article categories and deliver typed category reads/management through the API and approved Admin UI, using shared validation, OpenAPI-aware composition, RPC inference, stable errors/request IDs, and the existing workspace shell.
- [x] Allow Admin create/rename and unused-category deletion. Rename updates the display label without republishing articles or scheduling Embedding. Preserve the six fixed ticket categories and exclude tags, trees, or automatic article reassignment.
- [x] Enforce management authorization and Disabled/read-only checks on the server. Authorized staff may read category data for knowledge navigation; Customer receives no knowledge surface.
- [x] Show loading, input validation, action progress, success and actionable error feedback, and prevent duplicate submissions. Category names remain user-authored text across UI language changes.
- [x] Deliver honest unused-category behavior with the current data model. Real article-reference protection is connected as article relations arrive in 04/05; do not invent placeholder articles or fabricated reference counts for this slice.
- [x] Use focused API checks for the category workflow plus a representative denied mutation/read-only boundary; add only a small management journey where existing browser coverage cannot verify the new interaction. Follow approved prototype comparison and required repository checks.

## Comments

- Published from the user-approved 11-ticket breakdown. Implementation has not started; publication does not execute this ticket.
- **Implementation (ticket/03-knowledge-categories):** SHA `fff994a` on worktree `/home/fsx/workspace/wt-kb-03`. Added `knowledge_category` migration, `@repo/contracts` knowledge category schemas, `apps/api/knowledge` CRUD routes (`GET/POST/PATCH/DELETE /api/v1/knowledge/categories`) with CASL (Agent/Admin read, Admin mutate) and `READ_ONLY_MODE` on writes; `referenceCount` via stub counter until ticket 04/05 articles. Web: `features/knowledge`, `/desk/knowledge/categories`, Admin-only nav sub-link, bilingual UI. Tests: `knowledge-categories.integration.test.ts`, ability test, OpenAPI inventory (+4 ops), Playwright `knowledge-categories.spec.ts`. Verified: lint, typecheck, `pnpm test` (with test DB), `NEXT_PUBLIC_API_URL=... pnpm build`. Integration branch `feature/knowledge-base-rag` was unchanged at base `205ef47`; merge not required.
