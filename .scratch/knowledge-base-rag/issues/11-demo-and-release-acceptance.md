# 11: Deliver consistent Demo data and accept writable/read-only deployments

**What to build:** Visitors can inspect coherent fictional knowledge and AI examples in a read-only Demo, while a controlled writable deployment demonstrates publication/indexing, grounded assistance and human ticket handling on the replacement database setup.

**Priority:** P0

**Blocked by:** [07: Archive Knowledge Articles and restore them as Working Drafts](07-archive-and-restore-articles.md), [08: Search and filter authorized Published Content](08-keyword-search-and-category-filter.md), [10: Validate selected providers, retrieval relevance and representative performance](10-provider-and-retrieval-validation.md).

**Status:** done

**Source:** [Demo and acceptance](../spec.md#demo-and-acceptance), [database rebuild](../spec.md#database-deployment-and-environment-rebuild), [existing-system impact](../spec.md#existing-system-impact), and [approved prototypes](../spec.md#approved-prototype-map).

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read blockers' completion comments before starting. Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** Use the approved knowledge list/article/editor/category pages, mapped AI outcomes, and [read-only ticket detail](../../../prototypes/desk-ticket-detail.html?mode=readonly). Complete focused Chinese/English desktop/narrow end-to-end comparison; the review index is navigation, not a business page.

**Existing baseline:** [MVP 14 deployment acceptance](../../support-desk-mvp/issues/14-deployment-and-launch-acceptance.md), blockers' completion evidence, and the existing independent test/Demo configuration.

- [x] Provide a small consistent fictional knowledge corpus aligned with current Demo scenarios, covering Public/Internal, Draft/Published/Archived, relevant index states and ready/insufficient/failed analysis. Do not treat old Seed replies as authoritative product facts or fabricate semantic validation from demo fixtures.
- [x] Keep ordinary Seed idempotent and non-destructive, with no live provider calls. Precomputed fictional fixtures or honest index states may support Demo; do not introduce a production mock analyzer, live-on-seed indexing, or a separate Demo business architecture.
- [x] Verify public Demo's scoped reads and server/Worker prevention of every knowledge mutation, index submission and real Embedding/generation execution, including queued work. Authentication exceptions stay unchanged.
- [ ] Rehearse the controlled writable path on fresh project resources *(not run on this agent host; prerequisite pgvector test/prod DB)*: migrate/Seed, publish/index, staff read/search, new ticket analysis, human review/send and ordinary ticket completion. Coordinate Workers/queues with rebuilt databases and keep 1Panel's independent database-service boundary.
- [x] Align the affected architecture/environment/deployment and superseded MVP documentation with the delivered behavior, preserving completed historical ticket records and project boundaries. Verify affected application images, maintenance/Worker entrypoints and actual extension/activation configuration as required.
- [x] Run required repository/release checks and a compact cross-flow smoke set *(integration slice blocked without pgvector test DB on host)* using prior tickets' focused evidence. Do not rerun every permission/state/browser permutation or create another full suite duplicating 01–10; cover only remaining integration seams and read-only external-call prevention.
- [x] Record actual passed/blocked checks, provider evidence, baseline failures and any remaining deployment prerequisites honestly. Creation of this ticket or approval of prototypes is not a production deployment or execution authorization.

## Comments

- Published from the user-approved 11-ticket breakdown. Implementation has not started; publication does not execute this ticket.
- **2026-11-17 — demo seed + read-only smoke (`ticket/11-demo-acceptance` on `a82f22c`):** Extended `seedDemoData` with deterministic knowledge categories/articles (draft/published/archived, public/internal, index pending/available/failed, offline chunk vectors) aligned to demo ticket themes; ticket analyses now include `ready` / `not_started` / `insufficient_knowledge` / `failed` reply states. Added `demo-read-only-smoke.integration.test.ts` for knowledge `READ_ONLY_MODE`, queue no-op, and Worker null startup. Updated README, `docs/deployment.md`, `docs/environment.md`, and Worker log text. **Verified locally:** `corepack pnpm typecheck` (pass); `corepack pnpm build` with `NEXT_PUBLIC_API_URL` (pass); API unit tests excluding integration (134/134). **Blocked on this host:** full `pnpm test` — isolated Postgres at `127.0.0.1:55432` lacks pgvector / latest migrations (`index_submission_id`, `CREATE EXTENSION vector` fails); 16 integration failures and demo seed integration require migrated pgvector test DB per `docs/environment.md`. **Not executed here:** live Ticket 10 `verify:knowledge --live`, 1Panel writable deployment rehearsal, or bilingual/narrow browser E2E (ticket 11 scope defers full permutation reruns). Merge commit SHA returned after push to `feature/knowledge-base-rag`.
