# 03: Activate Embedding providers and rebuild Public Knowledge indexes

**What to build:** Switch the active Embedding provider manually and rebuild eligible knowledge in the background, with retrieval isolated by activation.

**Priority:** P0

**Blocked by:** [01](01-admin-provider-settings.md).

**Status:** ready-for-agent

**Source:** [Vector Processing requirements](../spec.md#vector-processing), [persistence design](../spec.md#persistence-and-activation), and [embedding compatibility](../spec.md#embedding-compatibility).

**Required reading:** [Full Feature Spec](../spec.md), [published indexing completion record](../../knowledge-base-rag/issues/06-public-publication-and-indexing.md), [knowledge-grounded replies completion record](../../knowledge-base-rag/issues/09-knowledge-grounded-ticket-replies.md), [provider verification record](../../knowledge-base-rag/issues/10-provider-and-retrieval-validation.md), and [retrieval-time eligibility ADR](../../../docs/adr/0004-knowledge-validity-at-retrieval-time.md).

- [ ] Wire the Embedding default into both document indexing and ticket query embedding through the compatible `POST /embeddings` interface. Validate vector dimensions, contents, and batch behavior.
- [ ] Implement explicit activation, vector provenance, and background reindexing of currently published Public Knowledge. Preserve index-state feedback and retry, and handle repeated or overlapping activations without publishing obsolete results.
- [ ] Filter retrieval to complete, eligible current releases from the active vector space. Preserve article reading, keyword search, and saved suggestion behavior during the rebuild.
- [ ] Verify end to end using two distinct 1024-dimensional mock providers and the publish/index/retrieve workflow. Cover old vectors, unpublished content, a superseded job, an overlapping publication, and reindex retry using the relevant isolated PostgreSQL and Redis services.

## Comments

- Published as an implementation handoff. Acceptance checks are pending.
