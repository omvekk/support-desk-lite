# 10: Validate selected providers, retrieval relevance and representative performance

**What to build:** A developer can preflight without requests and, only with explicit quota authorization, run a small fictional compatibility check that verifies the selected Embedding/reply pipeline, calibrates relevance, and records latency without relying on mock results.

**Priority:** P0

**Blocked by:** [09: Generate two-stage knowledge-grounded ticket reply suggestions](09-knowledge-grounded-ticket-replies.md).

**Status:** ready-for-human

**Source:** [Selected service/scale](../spec.md#selected-service-and-scale), [research evidence](../spec.md#research-evidence), and [required verification](../spec.md#required-verification-during-later-implementation).

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read blockers' completion comments before starting. Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** Developer-only verification has no dedicated product page or prototype. Use the real delivered indexing/analysis flow; do not create an evaluation dashboard or alter approved layouts for this check.

**Existing baseline:** [MVP 13 live-check approach and historical evidence](../../support-desk-mvp/issues/13-live-opendesign-validation.md). Its old three-call result does not validate the new Embedding/two-stage contracts.

- [x] Provide a no-request preflight for required server-only configuration and an explicitly invoked live path using the actual delivered model/index/retrieval/generation implementations, without printing credentials, sensitive prompts or raw diagnostics.
- [x] Require configured account access and explicit authorization for the selected quota before real calls. The reported 1M free tokens is not permission for this ticket's live execution; unavailable prerequisites must be recorded honestly, and mocks/preflight cannot satisfy the live acceptance.
- [ ] Use a small fixed fictional Chinese/English/mixed corpus with supported and unrelated questions. Verify selected Beijing model, 1024-dimensional responses, bounded batching, query/document compatibility, existing DeepSeek structured outputs and language behavior. Do not build a multi-provider comparison or repair framework.
- [ ] Calibrate and record a defensible relevance threshold and verify supported replies versus insufficient knowledge by inspecting the small set of actual outputs. Shape validation alone is not evidence that product procedures are supported by knowledge.
- [ ] Record actual Embedding/generation latency and token use. Run one representative exact-query measurement near the agreed database scale, using bounded local fixtures without paying to embed every scale-test row. Add no continuous stress test, large benchmark platform or invented SLA.
- [x] Keep normal tests, ordinary Seed, builds and public Demo independent of live provider access. Reuse deterministic protocol tests for failure/batching details rather than exercising every fault with paid calls.
- [x] Record concise evidence and limits in completion comments and align the Spec's verified parameters where needed. Keep this ticket open if required real compatibility/relevance evidence is absent; do not silently substitute a new model or provider.

## Comments

- Published from the user-approved 11-ticket breakdown. Implementation has not started; publication does not execute this ticket.
- **2026-11-17 — CLI + deterministic evidence (`ticket/10-provider-validation` on `26e8501`):** Added `corepack pnpm --filter @repo/api verify:knowledge --preflight` (no network; validates `QWEN_EMBEDDING_*` endpoints/model and OpenDesign endpoint/model; reports both API keys as booleans only) and `--live` gated by `KNOWLEDGE_LIVE_VALIDATION=1`, `BUSINESS_READ_ONLY=false`, and both keys. Live path reuses production `createKnowledgeEmbedder`, `createTicketBasicAnalyzer`, `createTicketReplyAnalyzer`, fixed fictional corpus (`knowledge-validation-corpus.ts`), batch padding (25 inputs) for batching bounds, in-memory cosine calibration, and one grounded generation sample when chunks qualify. `publicKnowledgeRetrievalMaxCosineDistance` remains **0.45** pending live distances; comment updated to point at `verify:knowledge --live`.
- **Tests:** `knowledge-provider-preflight.test.ts`, `knowledge-providers-cli.test.ts` (spawn CLI; no secret echo), `knowledge-retrieval-calibration.test.ts` (deterministic embedder seam), `cosine-distance.test.ts` — 12 tests passing in isolation.
- **Live blocked in agent environment:** No `apps/api/.env.local` on the runner; **no paid/live calls executed** (no fabricated success). Human with `QWEN_EMBEDDING_API_KEY`, `OPENDESIGN_API_KEY`, quota approval, and `KNOWLEDGE_LIVE_VALIDATION=1` should run `--live`, paste calibration JSON (distances, latencies, reply outcome), and adjust `0.45` only if evidence supports it. Ticket stays **ready-for-human** until that live evidence is recorded.
- **Docs:** `docs/environment.md`, `docs/architecture.md` link `verify:knowledge` next to Ticket 13 pattern.
