# 17: Polish the Scalar API reference

**What to build:** Developers can navigate and debug the implemented core business APIs through a clear Scalar reference with useful examples, authentication guidance, and accurate success/error descriptions. Core OpenAPI functionality is already delivered with the P0 interfaces; this is optional presentation work.

**Priority:** P1

**Blocked by:** [11: Insert, review, and manually send AI reply suggestions](11-reviewed-ai-reply.md), [12: Authorized manual resubmission of failed analysis](12-manual-ai-resubmission.md).

**Status:** ready-for-agent

**Source:** [Final Spec](../spec.md), confirmed @hono/zod-openapi + Scalar choice, API response ADR, and P1 documentation-presentation boundary.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** There is no dedicated approved Scalar HTML prototype. The [OpenAPI/Scalar decision](../spec.md#confirmed-openapi-and-interactive-documentation-choices) governs this developer reference; the product prototype index is not a documentation-page mock. Product UI design rules remain relevant only where this ticket touches product navigation.

- [ ] Respect the explicit no-dedicated-prototype boundary above. Verify this developer-only interface or compatibility evidence against its Spec requirements; do not invent an approved product screen or change the existing product layouts to accommodate it.
- [ ] Improve operation grouping, descriptions, representative request/response examples, and navigation in Scalar using the existing generated specification. Keep shared Zod schemas as the contract source and OpenAPI route definitions in the API; do not create a second schema set, generator, client transport, or documentation platform.
- [ ] Describe real cookie/session authentication and its intended origins rather than inventing bearer-token authentication. Better Auth endpoints retain their own protocol. Never embed demo-hidden credentials, API keys, database addresses/secrets, or raw provider diagnostics in examples.
- [ ] Document applicable validation, authentication, resource-scope, action, state/concurrency, read-only, and server error responses with the shared envelope, request ID, and field-issue schema. Do not imply global error handlers automatically produce all route documentation or typed RPC error unions.
- [ ] Examples preserve API enum values and the distinction between Resolved and Closed, even when the business interface displays translated state labels. Show only role-appropriate DTOs and fictional content; documentation/debugging grants no CASL, SQL, or DTO bypass.
- [ ] Explain public read-only versus full-business behavior. Actual debug requests go through the same server business-write restriction; public Demo cannot mutate tickets, enqueue jobs, or call AI. Do not add a proxy or privileged debug endpoint to bypass browser authentication or deployment restrictions.
- [ ] Preserve the confirmed next-intl bilingual business UI and original user/AI content. This ticket does not add an unconfirmed requirement to translate the entire developer reference into two languages or alter routes for documentation localization.
- [ ] Verify generated specification examples agree with actual request validation and success/error envelopes through focused automated checks. Add a browser smoke check that Scalar renders and can perform an authorized safe read; any write debugging tests run only against isolated test data in writable mode.
- [ ] Run repository lint/typecheck/test/build and required dependency/image verification for actual changes. Fix introduced failures and report existing lint separately. Documentation polish must not become a new P0 launch prerequisite.
