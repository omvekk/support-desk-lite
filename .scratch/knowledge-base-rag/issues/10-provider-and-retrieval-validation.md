# 10: Validate selected providers, retrieval relevance and representative performance

**What to build:** A developer can preflight without requests and, only with explicit quota authorization, run a small fictional compatibility check that verifies the selected Embedding/reply pipeline, calibrates relevance, and records latency without relying on mock results.

**Priority:** P0

**Blocked by:** [09: Generate two-stage knowledge-grounded ticket reply suggestions](09-knowledge-grounded-ticket-replies.md).

**Status:** ready-for-agent

**Source:** [Selected service/scale](../spec.md#selected-service-and-scale), [research evidence](../spec.md#research-evidence), and [required verification](../spec.md#required-verification-during-later-implementation).

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read blockers' completion comments before starting. Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** Developer-only verification has no dedicated product page or prototype. Use the real delivered indexing/analysis flow; do not create an evaluation dashboard or alter approved layouts for this check.

**Existing baseline:** [MVP 13 live-check approach and historical evidence](../../support-desk-mvp/issues/13-live-opendesign-validation.md). Its old three-call result does not validate the new Embedding/two-stage contracts.

- [ ] Provide a no-request preflight for required server-only configuration and an explicitly invoked live path using the actual delivered model/index/retrieval/generation implementations, without printing credentials, sensitive prompts or raw diagnostics.
- [ ] Require configured account access and explicit authorization for the selected quota before real calls. The reported 1M free tokens is not permission for this ticket's live execution; unavailable prerequisites must be recorded honestly, and mocks/preflight cannot satisfy the live acceptance.
- [ ] Use a small fixed fictional Chinese/English/mixed corpus with supported and unrelated questions. Verify selected Beijing model, 1024-dimensional responses, bounded batching, query/document compatibility, existing DeepSeek structured outputs and language behavior. Do not build a multi-provider comparison or repair framework.
- [ ] Calibrate and record a defensible relevance threshold and verify supported replies versus insufficient knowledge by inspecting the small set of actual outputs. Shape validation alone is not evidence that product procedures are supported by knowledge.
- [ ] Record actual Embedding/generation latency and token use. Run one representative exact-query measurement near the agreed database scale, using bounded local fixtures without paying to embed every scale-test row. Add no continuous stress test, large benchmark platform or invented SLA.
- [ ] Keep normal tests, ordinary Seed, builds and public Demo independent of live provider access. Reuse deterministic protocol tests for failure/batching details rather than exercising every fault with paid calls.
- [ ] Record concise evidence and limits in completion comments and align the Spec's verified parameters where needed. Keep this ticket open if required real compatibility/relevance evidence is absent; do not silently substitute a new model or provider.

## Comments

- Published from the user-approved 11-ticket breakdown. Implementation has not started; publication does not execute this ticket.
