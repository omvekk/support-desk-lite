# 01: Manage provider entries and defaults through the Admin API

**What to build:** Persist multiple provider entries per type and make their metadata and explicit default actions available to Admin through the versioned Hono API.

**Priority:** P0

**Blocked by:** None.

**Status:** resolved

**Source:** [AI Assistant Spec](../spec.md#admin-management-and-navigation) and [persistence design](../spec.md#persistence-and-activation).

**Required reading:** [Full Feature Spec](../spec.md), [MVP Spec](../../support-desk-mvp/spec.md), [architecture](../../../docs/architecture.md), [API response ADR](../../../docs/adr/0001-unified-api-response-contract.md), and [authorization ADR](../../../docs/adr/0002-api-local-casl-authorization.md). Read the [MVP identity and permissions completion record](../../support-desk-mvp/issues/02-demo-identity-and-access.md).

- [x] Create a migration and shared Zod contracts for Provider Configurations, metadata, and explicit default selection. Preserve independent defaults for AI Analysis and Vector Processing. Store the optional request for 1024 dimensions on Embedding configurations only.
- [x] Add the admin-only subrouter with explicit OpenAPI errors, unified response validation, API-local policy checks, and the write restriction. Support listing, creating, and updating entries. Implement analysis activation and provide the persistence boundary used by Ticket 03 for Embedding activation.
- [x] Encrypt API keys and allow edits only while a configuration is inactive. Check the edit lock against the current default at the write boundary, including for display-name and key changes.
- [x] Accept publicly routable HTTPS Base URLs and enforce the public outbound boundary for both Worker consumers. Verify rejection of HTTP and non-public destinations, including at destination resolution.
- [x] Verify via the HTTP API that all default edits and calls from other roles are rejected, credentials stay private, and concurrent selections leave one default. Verify that switching makes the former default editable and saving it leaves the new default in effect. Use dedicated isolated data for the migration and concurrent-write checks.

## Comments

- Implemented `provider_configuration` plus singleton `provider_default(provider_type, provider_configuration_id, updated_at)` with a composite foreign key preventing type mismatch. Migration `20261120101840_mean_ulik` was generated with Drizzle and applied only to the isolated `support_desk_test` database. Defaults remain independent and are created lazily under a row lock.
- Added shared contracts in `packages/contracts/src/provider-configurations.ts`, the Admin-only `/api/v1/providers` OpenAPI subrouter, CASL `ProviderConfiguration` rules, and explicit 401/403/404/409/422/500 declarations. Analysis activation is complete; Embedding activation deliberately returns 422 until Ticket 03 adds rebuild semantics, while the persistence function already supports both types.
- API keys use AES-256-GCM with a versioned envelope, fresh IV per write, and provider-type AAD. The cipher is injected through `CreateAppOptions`; `AI_PROVIDER_ENCRYPTION_KEY` is optional for read-only API startup and required for writable API/Worker startup. Responses, errors, and OpenAPI contain no key or ciphertext.
- Added synchronous API-boundary HTTPS/public-host validation and a shared Worker outbound guard that resolves DNS, rejects any non-public address (including IPv4-mapped IPv6), pins validated addresses at connect time, and rejects redirects. Tests inject lookup/transport; no real network is used.
- Verification: 138 focused API tests passed (providers, OpenAPI inventory/presentation, composition, ability, env, Worker env); `@repo/contracts` passed 40 tests. `corepack pnpm typecheck`, `corepack pnpm lint` (0 errors; 15 pre-existing warnings), and `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` passed. The full API test run passed 330/331 tests; the sole failure is the pre-existing `demo/seed.integration.test.ts` expectation that every demo analysis is `completed`, while the unchanged base fixture intentionally seeds one `failed` analysis.
