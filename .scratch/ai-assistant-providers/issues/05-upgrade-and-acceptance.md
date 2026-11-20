# 05: Verify upgrade and deployment

**What to build:** Document and verify upgrade from the environment-configured providers to Admin-managed defaults in writable and read-only deployments.

**Priority:** P0

**Blocked by:** [02](02-chat-completions-runtime.md), [03](03-embedding-activation-and-rebuild.md), [04](04-ai-assistant-settings-pages.md).

**Status:** ready-for-agent

**Source:** [Upgrade path](../spec.md#upgrade-path) and [verification entry points](../spec.md#verification-entry-points).

**Required reading:** [Full Feature Spec](../spec.md), [environment contract](../../../docs/environment.md), [deployment](../../../docs/deployment.md), [MVP provider validation record](../../support-desk-mvp/issues/13-live-opendesign-validation.md), and [Embedding provider validation record](../../knowledge-base-rag/issues/10-provider-and-retrieval-validation.md).

- [ ] Align runtime environment contracts, Compose templates, deployment instructions, and the architecture record. Document the first Admin setup, encryption configuration, and the first managed index rebuild.
- [ ] Verify an upgrade with existing tickets, published articles, and legacy chunks. Verify a fresh installation without configured providers and a read-only startup without live AI execution.
- [ ] Run the repository's lint, typecheck, test, build and migration generation checks. Verify startup for affected images and review the test evidence at the three confirmed entry points.
- [ ] Record mock and live evidence separately. Any real provider requests require separate authorization and use fictional input for compatibility and relevance checks.

## Comments

- Published as an implementation handoff. Acceptance checks are pending.
