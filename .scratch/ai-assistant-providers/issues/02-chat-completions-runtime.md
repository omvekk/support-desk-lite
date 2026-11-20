# 02: Run ticket analysis with the selected Chat Completions provider

**What to build:** Use the saved AI Analysis default in the real analysis Worker while preserving both generation stages and their business rules.

**Priority:** P0

**Blocked by:** [01](01-admin-provider-settings.md).

**Status:** resolved

**Source:** [AI Analysis requirements](../spec.md#ai-analysis) and [verification entry points](../spec.md#verification-entry-points).

**Required reading:** [Full Feature Spec](../spec.md), [MVP AI behavior](../../support-desk-mvp/spec.md#confirmed-ai-analysis-behavior), [async analysis completion record](../../support-desk-mvp/issues/10-asynchronous-ai-analysis.md), [knowledge-grounded replies completion record](../../knowledge-base-rag/issues/09-knowledge-grounded-ticket-replies.md), and [two-stage analysis ADR](../../../docs/adr/0003-separate-basic-analysis-and-knowledge-replies.md).

- [x] Load the selected configuration once per attempt and call the configured model through the existing OpenAI-compatible Chat Completions adapter in JSON mode. Preserve request timeout, SDK retry settings, and Zod validation.
- [x] Apply subsequent default selections to later attempts without restarting the Worker. An edited inactive configuration, including a changed key, is used only after explicit activation. Preserve successful basic output on reply retry and use the existing sanitized failure behavior when configuration is missing or the call fails.
- [x] Verify at the Worker boundary with mock providers that only Chat Completions is invoked, a running attempt keeps its configuration, and the following attempt sees the explicitly selected default.

## Comments

- Implemented the DB-backed `createAnalysisProviderResolver` in `apps/api/src/providers/resolve-analysis-provider.ts`. It joins the `analysis` default pointer to its `provider_configuration`, verifies the type and public HTTPS Base URL, decrypts the key with Ticket 01's `ApiKeyCipher`, and returns a frozen `{providerConfigurationId, baseURL, model, apiKey}` snapshot or `null` for missing, invalid, undecryptable, or unavailable configuration. There is no module/Worker cache.
- `processTicketAnalysis` now calls `runtime.loadAnalysisProvider()` exactly once per processor invocation, after submission preparation and before either stage. The same pair serves basic analysis and grounded reply. Missing configuration follows the existing `provider_unavailable` path: final-attempt basic or reply failure as applicable, with saved basic output retained and no environment fallback or provider request.
- `apps/api/src/worker.ts` now builds the cipher from `AI_PROVIDER_ENCRYPTION_KEY`, creates the resolver, and passes `createPublicOutboundFetch()` into both analyzers. Startup no longer constructs analyzers from `OPENDESIGN_*`; the read-only guard remains before environment parsing, database/Redis, cipher, and provider construction. `workerEnvSchema` no longer requires `OPENDESIGN_*`, while `opendesignEndpointEnvSchema` and `opendesignProviderEnvSchema` remain for `verify:opendesign`.
- The analysis test runtime and `scripts/e2e-worker.ts` now inject a per-attempt deterministic provider loader/analyzer pair. Existing chunks, query embedding, and knowledge-index behavior are unchanged; embedding activation, rebuild, provenance, and retrieval SQL remain out of scope for Ticket 03.
- Added `analysis-provider-runtime.integration.test.ts` on isolated PostgreSQL/Redis with a deterministic mock HTTP provider. It covers Chat Completions-only JSON-mode requests, frozen in-flight snapshots, new defaults on later attempts and after failure backoff without Worker restart, inactive key edits taking effect only after activation, missing default final failure, and undecryptable key reply failure with saved-basic reuse and zero provider requests.
- Verification: focused API runtime tests 5/5 passed and the adapted analysis suites passed; full API run 336/337 with only the known pre-existing `demo/seed.integration.test.ts` analysis-status failure. `corepack pnpm typecheck`, `corepack pnpm lint` (0 errors; 15 pre-existing warnings), `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build`, and `@repo/contracts` tests 40/40 passed. `docs/architecture.md` and `docs/environment.md` were updated to reflect DB-backed analysis defaults and the remaining developer-only `OPENDESIGN_*` configuration.
