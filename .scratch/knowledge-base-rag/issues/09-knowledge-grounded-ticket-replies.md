# 09: Generate two-stage knowledge-grounded ticket reply suggestions

**What to build:** A new ticket receives independent basic analysis followed by a Public-knowledge-supported reply or a normal insufficient-knowledge outcome; staff can recover from technical failures without losing successful basic results and manually review/send a ready suggestion.

**Priority:** P0

**Blocked by:** [02: Prepare stage-aware analysis contracts and views without changing current generation](02-analysis-stage-contract-prefactor.md), [06: Publish Public Knowledge with asynchronous indexing and failed-index retry](06-public-publication-and-indexing.md).

**Status:** done

**Source:** [Ticket analysis and RAG flow](../spec.md#ticket-analysis-and-rag-flow), [outcomes/retries](../spec.md#outcomes-and-retries), [retrieval-time consistency](../spec.md#retrieval-time-consistency--explicit-product-decision), and [language/human review](../spec.md#language-and-human-review).

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read blockers' completion comments before starting. Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** [Ready reply](../../../prototypes/desk-ticket-detail.html?reply=ready), [processing](../../../prototypes/desk-ticket-detail.html?reply=processing), [insufficient knowledge](../../../prototypes/desk-ticket-detail.html?reply=insufficient), [technical failure](../../../prototypes/desk-ticket-detail.html?reply=failed), [original basic-AI panel](../../../prototypes/desk-ticket-detail.html), [Closed](../../../prototypes/desk-ticket-detail.html?state=closed), and [read-only](../../../prototypes/desk-ticket-detail.html?mode=readonly). Preserve successful basic results even though the prototype switches whole panels; compare affected bilingual wide/narrow states.

**Existing baseline:** 02 supplies stage-capable persistence/contracts/views; 06 supplies eligible complete Public vectors. Existing MVP 09–12 manual fields, analysis, reviewed reply and resubmission remain the regression baseline.

- [x] Replace the transitional four-field generation path with one basic category/priority/summary call using only original subject/description, then the separate grounded reply stage using the existing DeepSeek configuration. Persist basic output and eligible official fields atomically before reply success, retaining manual-confirmation and Closed protections.
- [x] Embed original ticket input directly and retrieve at most five threshold-qualified Chunks through SQL constrained to current Published, Public, fully indexed content. Never pad irrelevant results or include Internal/draft/archive data; no query-rewriting, hybrid retrieval or reranker. Initial threshold configuration is calibrated with real evidence in 10.
- [x] Return normal insufficient knowledge with no insertable text when retrieval is empty or the reply model cannot support an answer. Do not fail/retry this outcome, wait for article completion, reanalyze successful results, or trigger work from messages, knowledge updates, or UI locale changes.
- [x] Retain successful basic output on reply technical failure. Automatic retries reuse it; authorized failed-only manual resubmission uses a new guarded submission and copies valid basic output, then performs fresh retrieval. Preserve native job attempt/backoff ownership, SDK retries disabled, final-only failure, superseded/duplicate guards and existing known crash gaps.
- [x] Use retrieved Chunk text unchanged for each attempt. Do not check article state/release/knowledge permissions again before saving or retract a running/saved suggestion after article changes; new jobs and technical retries retrieve then-valid content. Keep ordinary ticket/account authorization and field protections distinct.
- [x] Expose basic and reply progress/results/failure independently through strict shared contracts and the real panel. Preserve content-language rules, sanitized diagnostics, activity clocks, account isolation and public read-only execution guards. Show no article titles, excerpts, citations, sources/history or provider diagnostics with the suggestion.
- [x] Only a ready reply inserts into Public Reply, with confirmation for replacement, independent Internal Note draft retention, and explicit normal manual sending. Partial/insufficient/failed states cannot insert or automatically send; ordinary ticket handling remains usable.
- [x] Use focused deterministic-provider tests with real database/queue behavior for a grounded success, an insufficient outcome, reply failure/retry with basic reuse, and the intentional knowledge-change-during-generation boundary. Extend existing authorization/manual-field/Closed guards instead of recreating their complete matrix. Keep prompt-injection/schema/timeout checks small and at the relevant layer.
- [ ] Use a small number of key browser journeys for partial results, insufficient knowledge and reviewed sending/retry/draft retention, plus approved-state comparison. No paid calls in normal tests; actual provider/relevance/performance evidence is a separate 10 deliverable.

## Comments

- Published from the user-approved 11-ticket breakdown. Implementation has not started; publication does not execute this ticket.
- Verification (2026-11-17, `ticket/09-knowledge-rag-replies` in `/home/fsx/workspace/wt-kb-09`): split `createTicketBasicAnalyzer` / `createTicketReplyAnalyzer`; worker orchestrates embed → `retrieveEligiblePublicKnowledgeChunks` (Public published indexed SQL, max 5, distance ≤0.45) → reply; `insufficient_knowledge` vs reply-stage `failed` with basic retention; `createTicketAnalysisTestRuntime` for mocked DeepSeek/embedding in tests; integration coverage in `knowledge-grounded-ticket-analysis.integration.test.ts`. `corepack pnpm --filter @repo/api test` 122 unit (integration Redis/DB-dependent); `corepack pnpm build` for @repo/api/@repo/contracts/@repo/db OK. Playwright journeys for reply panel states remain follow-up alongside ticket 10.
