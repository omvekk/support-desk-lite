# 03: Activate Embedding providers and rebuild Public Knowledge indexes

**What to build:** Switch the active Embedding provider manually and rebuild eligible knowledge in the background, with retrieval isolated by activation.

**Priority:** P0

**Blocked by:** [01](01-admin-provider-settings.md).

**Status:** resolved

**Source:** [Vector Processing requirements](../spec.md#vector-processing), [persistence design](../spec.md#persistence-and-activation), and [embedding compatibility](../spec.md#embedding-compatibility).

**Required reading:** [Full Feature Spec](../spec.md), [published indexing completion record](../../knowledge-base-rag/issues/06-public-publication-and-indexing.md), [knowledge-grounded replies completion record](../../knowledge-base-rag/issues/09-knowledge-grounded-ticket-replies.md), [provider verification record](../../knowledge-base-rag/issues/10-provider-and-retrieval-validation.md), and [retrieval-time eligibility ADR](../../../docs/adr/0004-knowledge-validity-at-retrieval-time.md).

- [x] Wire the Embedding default into both document indexing and ticket query embedding through the compatible `POST /embeddings` interface. Send `dimensions: 1024` only when selected on the configuration. Validate 1024-dimensional results, vector values, and batch behavior in both modes.
- [x] Implement explicit activation, vector provenance, and background reindexing of currently published Public Knowledge. Preserve index-state feedback and retry, and handle repeated or overlapping activations without publishing obsolete results.
- [x] Filter retrieval to complete, eligible current releases from the active vector space. Preserve article reading, keyword search, and saved suggestion behavior during the rebuild. Expose the state and completed/failed counts of the current rebuild for the settings summary. Keep individual status and retry in Knowledge.
- [x] Verify end to end using two distinct 1024-dimensional mock providers and the publish/index/retrieve workflow. Cover old vectors, unpublished content, a superseded job, an overlapping publication, and reindex retry using the relevant isolated PostgreSQL and Redis services.

## Comments

- Migration `20261120104744_bright_nebula` adds `embedding_activation` (immutable model/Base URL/dimensions provenance), `provider_default.embedding_activation_id`, `knowledge_article.index_activation_id`, and `knowledge_chunk.activation_id` with retrieval/summary indexes. No legacy backfill or fake activation: rows with null activation remain permanently ineligible.
- Shared contracts now expose `embeddingRebuildSummarySchema` (status `not_configured | empty | rebuilding | completed | completed_with_failures`, totals, completed/failed, eligible pre-confirmation count) through `GET /api/v1/providers/embedding-rebuild` and the activation response. The endpoint is Admin-only and readable in read-only mode.
- The embedding client applies `dimensions: 1024` only when the configuration requests it, validates every vector as 1024 finite numbers, classifies malformed vectors as `invalid_response`, and keeps batching, two-way parallelism, timeout, and SDK `maxRetries: 0`. Provider calls use ticket 01's `createPublicOutboundFetch`.
- Activation runs in one transaction: lock the Embedding default row `FOR UPDATE`, verify the configuration and key, return the existing activation idempotently, insert a new activation, lock/reset every currently published Public release to a fresh submission and `pending`, point the default, supersede the previous activation, commit, then enqueue per article. Zero articles produce `empty` with no jobs. Publication/archive/restore/retry take the same default row `FOR SHARE` before touching the article (default row → article lock order).
- Index jobs carry `activationId`; start/failure/completion guards require the article activation, submission, published revision, and state. Stale jobs no-op before a provider call and cannot insert vectors or fail a newer submission. Retrieval requires both article and chunk activation to equal the captured active activation, with no legacy or older-space fallback. A missing active configuration is a technical `provider_unavailable`; a successful query with zero rows remains `insufficient_knowledge`.
- Demo seed/reset and the E2E Worker create/use a deterministic active activation with chunk activation ids, so demo RAG remains coherent without real provider calls.
- Verification: after merging ticket 02's per-attempt analysis provider loader, `corepack pnpm --filter @repo/api exec vitest run src/analysis src/providers src/knowledge src/config/worker-env.test.ts --no-file-parallelism` passed 187/187 with isolated PostgreSQL and Redis. The full API suite passed 360/361; the only failure is the known pre-existing `demo/seed.integration.test.ts` analysis-status expectation. `corepack pnpm --filter @repo/contracts test` passed 41/41; `corepack pnpm typecheck` and `corepack pnpm lint` (0 errors; 15 pre-existing warnings) passed; `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` passed; `db:generate` produced only the expected migration and then reported no further changes.
- Deviations: the activation response embeds the same rebuild summary while `GET /api/v1/providers/embedding-rebuild` remains the read endpoint; `eligibleArticleCount` is derived dynamically rather than stored as a confirmation snapshot. Demo seed uses the deployment encryption material when `seed:demo` has it and otherwise falls back to a documented demo-only key for tests/E2E.
- Merge: absorbed integration tip `d90a8c7` (ticket 02 per-attempt analysis provider runtime). The merged runtime loads the analysis snapshot once per attempt and captures the Embedding activation separately at the reply retrieval boundary, so neither loader re-reads the other default.
- E2E note: global setup completed fixture purge, demo seed, knowledge reset, Redis flush, and the deterministic Worker start. Playwright browser execution could not run because the Chromium headless shell is not installed in this environment (`pnpm exec playwright install` required); no application assertion failed before browser launch.
