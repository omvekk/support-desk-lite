# 02: Prepare stage-aware analysis contracts and views without changing current generation

**What to build:** Authorized staff keep the existing working AI analysis, retry, and reviewed-reply experience while the stored/read result and panel become capable of representing basic results and reply outcomes independently.

**Priority:** P0

**Blocked by:** None (can start immediately).

**Status:** done

**Source:** [Analysis state and response proposal](../spec.md#analysis-state-and-response-proposal), [language and human review](../spec.md#language-and-human-review), and [existing-system impact](../spec.md#existing-system-impact).

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read blockers' completion comments before starting. Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** [Existing AI panel](../../../prototypes/desk-ticket-detail.html), [pending](../../../prototypes/desk-ticket-detail.html?ai=pending), [failed](../../../prototypes/desk-ticket-detail.html?ai=failed), [knowledge reply states](../spec.md#approved-prototype-map), [Closed](../../../prototypes/desk-ticket-detail.html?state=closed), and [read-only](../../../prototypes/desk-ticket-detail.html?mode=readonly). Inspect shared resources and compare affected Chinese/English wide/narrow presentation. The RAG demo's whole-panel replacement is not permission to hide successful basic results.

**Existing baseline:** [MVP 10 analysis](../../support-desk-mvp/issues/10-asynchronous-ai-analysis.md), [11 reviewed reply](../../support-desk-mvp/issues/11-reviewed-ai-reply.md), and [12 resubmission](../../support-desk-mvp/issues/12-manual-ai-resubmission.md), including completion records.

- [x] Introduce the minimum successful-basic marker and independent reply outcome/progress representation across persistence, strict shared response schemas, authorized reads, and the existing staff panel. Physical field/DTO names remain an engineering choice consistent with the Spec.
- [x] Keep the existing generation endpoint/model, one-call production analyzer, and successful/failed legacy business behavior working during this prefactor; adapt its real results to the stage-capable representation. Actual replacement with two generation calls and RAG belongs to 09.
- [x] Keep pending/processing/completed/failed meaningful, represent unavailable reply text explicitly, and render retained basic results without requiring all four old result fields. Verify new partial/insufficient presentation with small deterministic fixtures; do not fabricate production progress or fake grounded replies.
- [x] Preserve latest-submission and Customer exclusion rules, active-account/current-Assignee authorization, independent manual-field protection, Closed behavior, activity clocks, polling, and ordinary failed-only resubmission.
- [x] Update the existing typed client/response consumers and Demo fixtures coherently; keep Public Reply insertion, replacement confirmation, human sending, and independent message drafts intact. Do not add a second API version, generic compatibility framework, source payload, or analysis-history UI.
- [x] Extend existing focused contract/application checks for valid state combinations and one representative existing analysis-to-reviewed-reply journey. Reuse existing authorization/queue regressions instead of duplicating their entire matrix.
- [x] Run required repository checks for the actual changes and record any necessary schema generation; preserve current provider-call count until 09 and make no paid/live calls in ordinary tests.

## Comments

- Published from the user-approved 11-ticket breakdown. Implementation has not started; publication does not execute this ticket.
- Verification (2026-11-17, `ticket/02-analysis-stages` in `/home/fsx/workspace/wt-kb-02`): added `ticket_analysis_reply_status`, `basic_completed_at`, and `reply_failure_reason` via Drizzle migration `packages/db/drizzle/20261116170556_premium_mindworm/`; staff ticket detail `analysis` is now `submissionId` + discriminated `basic`/`reply` (`packages/contracts/src/ticket-analysis-presentation.ts`); single-call worker still completes legacy four-field output but persists stage fields; manual resubmit copies saved basic output; panel shows retained basic results with independent reply outcomes (ready / insufficient / reply failed). `corepack pnpm typecheck` 7/7; `corepack pnpm test` (contracts 35, web 55, api 113 unit; integration skipped without `TEST_DATABASE_URL`); `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` 4/4; Biome on changed paths clean. Merged integration tip `feature/knowledge-base-rag` (includes ticket 01 pgvector) before finish.
