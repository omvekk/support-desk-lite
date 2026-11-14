# 17: Polish the Scalar API reference

**What to build:** Developers can navigate and debug the implemented core business APIs through a clear Scalar reference with useful examples, authentication guidance, and accurate success/error descriptions. Core OpenAPI functionality is already delivered with the P0 interfaces; this is optional presentation work.

**Priority:** P1

**Blocked by:** [11: Insert, review, and manually send AI reply suggestions](11-reviewed-ai-reply.md), [12: Authorized manual resubmission of failed analysis](12-manual-ai-resubmission.md).

**Status:** resolved

**Source:** [Final Spec](../spec.md), confirmed @hono/zod-openapi + Scalar choice, API response ADR, and P1 documentation-presentation boundary.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** There is no dedicated approved Scalar HTML prototype. The [OpenAPI/Scalar decision](../spec.md#confirmed-openapi-and-interactive-documentation-choices) governs this developer reference; the product prototype index is not a documentation-page mock. Product UI design rules remain relevant only where this ticket touches product navigation.

- [x] Respect the explicit no-dedicated-prototype boundary above. Verify this developer-only interface or compatibility evidence against its Spec requirements; do not invent an approved product screen or change the existing product layouts to accommodate it.
- [x] Improve operation grouping, descriptions, representative request/response examples, and navigation in Scalar using the existing generated specification. Keep shared Zod schemas as the contract source and OpenAPI route definitions in the API; do not create a second schema set, generator, client transport, or documentation platform.
- [x] Describe real cookie/session authentication and its intended origins rather than inventing bearer-token authentication. Better Auth endpoints retain their own protocol. Never embed demo-hidden credentials, API keys, database addresses/secrets, or raw provider diagnostics in examples.
- [x] Document applicable validation, authentication, resource-scope, action, state/concurrency, read-only, and server error responses with the shared envelope, request ID, and field-issue schema. Do not imply global error handlers automatically produce all route documentation or typed RPC error unions.
- [x] Examples preserve API enum values and the distinction between Resolved and Closed, even when the business interface displays translated state labels. Show only role-appropriate DTOs and fictional content; documentation/debugging grants no CASL, SQL, or DTO bypass.
- [x] Explain public read-only versus full-business behavior. Actual debug requests go through the same server business-write restriction; public Demo cannot mutate tickets, enqueue jobs, or call AI. Do not add a proxy or privileged debug endpoint to bypass browser authentication or deployment restrictions.
- [x] Preserve the confirmed next-intl bilingual business UI and original user/AI content. This ticket does not add an unconfirmed requirement to translate the entire developer reference into two languages or alter routes for documentation localization.
- [x] Verify generated specification examples agree with actual request validation and success/error envelopes through focused automated checks. Add a browser smoke check that Scalar renders and can perform an authorized safe read; any write debugging tests run only against isolated test data in writable mode.
- [x] Run repository lint/typecheck/test/build and required dependency/image verification for actual changes. Fix introduced failures and report existing lint separately. Documentation polish must not become a new P0 launch prerequisite.

## Comments

- Kept Scalar as a developer-only API reference. No dedicated approved Scalar prototype exists, so no product screen or business UI layout was invented or changed.
- Grouped operations under Health, Identity, Tickets, Conversations, Lifecycle, and Analysis. Added stable operation IDs, operation and tag descriptions, Scalar navigation defaults, and representative request/success/error examples. The examples use the existing `packages/contracts` schemas as their type and runtime validation source; no duplicate contract or generator was added.
- Documented the Better Auth browser session cookie, configured `WEB_ORIGIN`, browser-facing `NEXT_PUBLIC_API_URL`, server-only `API_INTERNAL_URL`, and the fact that Better Auth endpoints retain their own protocol. No bearer security scheme, credentials, API keys, internal database details, provider diagnostics, proxy, or authorization bypass appears in the reference.
- Added shared-schema descriptions for the business envelope, request ID, normalized validation issues, role and ticket enums, and ticket creation fields. Response examples cover validation, missing session, forbidden action, read-only mode, out-of-scope resources, state/concurrency conflict, invalid assignee, and sanitized generic server failure. Customer and staff detail examples parse against their role-specific DTO union; the close example preserves `resolved` → `closed`.
- Scalar browser smoke passed against the isolated test Compose database: signed in with an isolated Admin fixture, opened the Scalar Test Request panel, sent only `GET /api/v1/me`, and received HTTP 200 with the shared current-user schema. The Scalar screenshot was inspected; navigation, descriptions, and request UI rendered without visible errors. No business write was sent. The isolated test Compose containers, network, and volumes were removed afterward.
- Verification: focused OpenAPI Vitest passed 3/3; focused production Playwright smoke passed 1/1; root `corepack pnpm typecheck` and `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` passed. Root `corepack pnpm lint` remains at baseline (62 errors, 200 warnings, 60 infos); changed files pass Biome. JSON diagnostic comparison against parent `e73ab5e550752a37b7c4ac9d15ee2521a8a71fb2` found 0 added and 0 removed diagnostics. At the integration coordinator's instruction, the full root `corepack pnpm test` was deferred to avoid touching shared test services; focused API and browser tests for this ticket passed. No dependency, migration, or image change was needed.
