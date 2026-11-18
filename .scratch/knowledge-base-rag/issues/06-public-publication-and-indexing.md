# 06: Publish Public Knowledge with asynchronous indexing and failed-index retry

**What to build:** Admin publishes Public Knowledge that staff can immediately read, sees its real asynchronous indexing progress, and can retry a final failed current index; only a complete eligible release becomes usable by RAG.

**Priority:** P0

**Blocked by:** [01: Rebuild pgvector-capable environments and preserve existing workflows](01-pgvector-environment.md), [05: Publish Internal Knowledge and read authorized Published Content](05-internal-publication-and-reading.md).

**Status:** done

**Source:** [Indexing and Embedding](../spec.md#indexing-and-embedding), [minimal queue flow](../spec.md#minimal-queue-flow), [publication transitions](../spec.md#publication-transitions), and [module/persistence proposal](../spec.md#module-and-persistence-proposal).

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read blockers' completion comments before starting. Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** [Public article](../../../prototypes/knowledge-article.html?id=KB-101), [editor](../../../prototypes/knowledge-editor.html), [index failure after publication](../../../prototypes/knowledge-editor.html?index=fail), [failed-index display/retry](../../../prototypes/knowledge-editor.html?index=failed-now), and [knowledge list](../../../prototypes/knowledge-list.html). Compare actual publication/index feedback, not prototype timers.

**Existing baseline:** [MVP 10 native queue/enqueue reliability](../../support-desk-mvp/issues/10-asynchronous-ai-analysis.md) and its accepted limitations; blockers supply vector-capable environments and publication/read flow.

- [x] Publish Public content/updates with immediate staff reading and immediate exclusion of old release Chunks. Public-to-Internal changes remove subsequent retrieval eligibility; Internal-to-Public waits for its new complete index. Draft saves do not index.
- [x] Use deterministic Markdown structure-aware chunking with the Spec's initial size/overlap and title/section context, and the selected Beijing qwen3.7-text-embedding model at 1024 dimensions. Store current-release Chunks/vectors in the same PostgreSQL application database; no Internal/draft/archive input reaches Embedding.
- [x] Commit publication/index identity before enqueueing an identifier-only job on the independent index Queue sharing Redis and Worker deployment. Use concurrency 1, native two attempts/fixed 3-second backoff, bounded provider batches/parallelism and no SDK retry layering.
- [x] Perform external work outside transactions; atomically enable the entire new Chunk set only after successful persistence and current publication/release/submission checks. Reject obsolete/duplicate completion and failure; expose no partial set or old-vector fallback.
- [x] Expose pending/processing/available/failed and a sanitized reason in Admin reads/UI. A detected enqueue failure preserves publication and records current-index failure when possible. Index progress does not invalidate the article editor's business version.
- [x] Allow Admin to conditionally retry only the current finally failed Public index with a fresh submission identity; reject concurrent duplicate or inapplicable retries. Keep native recovery/known commit-enqueue and persistence gaps, without Outbox, leases, scanners or exactly-once promises.
- [x] Enforce writable mode before enqueue and Worker execution, including already queued jobs; keep credentials/provider details server-only and all normal tests/Seed free of real calls. Account-backed compatibility and semantic calibration are verified separately in 10.
- [x] Use a compact real PostgreSQL/Redis integration set for normal success, retry/final failure, complete-set activation, and stale/manual-retry identity protection; reuse existing native recovery coverage where applicable. One focused Admin publish-to-index/retry journey plus approved-state comparison is sufficient; add no fault-injection platform.
- [x] Run required repository/schema/affected image and Worker-startup checks for the actual changes, and update the relevant environment/operational facts without expanding the minimal queue system.

## Comments

- Published from the user-approved 11-ticket breakdown. Implementation has not started; publication does not execute this ticket.
- **Implementation (ticket/06-public-indexing):** Public publish enabled; migration `20261116174631_burly_molten_man` adds `knowledge_index_state`, article index columns, `knowledge_chunk` with `vector(1024)`. BullMQ queue `knowledge-index`, Worker concurrency 1, `POST .../index-submissions` retry API. Deterministic chunker + `createDeterministicKnowledgeEmbedder` in tests; qwen embedder + `QWEN_EMBEDDING_*` for writable Worker. Web editor shows index state and failed retry. Tests: `chunk-markdown.test.ts`, `knowledge-index.integration.test.ts` (with `TEST_DATABASE_URL` + `TEST_REDIS_URL`). Verified: typecheck, test (117 API unit), build with `NEXT_PUBLIC_API_URL`.
