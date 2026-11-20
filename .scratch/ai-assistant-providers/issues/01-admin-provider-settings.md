# 01: Manage provider entries and defaults through the Admin API

**What to build:** Persist multiple provider entries per type and make their metadata and explicit default actions available to Admin through the versioned Hono API.

**Priority:** P0

**Blocked by:** None.

**Status:** ready-for-agent

**Source:** [AI Assistant Spec](../spec.md#admin-management-and-navigation) and [persistence design](../spec.md#persistence-and-activation).

**Required reading:** [Full Feature Spec](../spec.md), [MVP Spec](../../support-desk-mvp/spec.md), [architecture](../../../docs/architecture.md), [API response ADR](../../../docs/adr/0001-unified-api-response-contract.md), and [authorization ADR](../../../docs/adr/0002-api-local-casl-authorization.md). Read the [MVP identity and permissions completion record](../../support-desk-mvp/issues/02-demo-identity-and-access.md).

- [ ] Create a migration and shared Zod contracts for provider entries, metadata, and explicit default selection. Preserve independent defaults for AI Analysis and Vector Processing.
- [ ] Add the admin-only subrouter with explicit OpenAPI errors, unified response validation, API-local policy checks, and the write restriction. Support listing, creating, and updating entries. Implement analysis activation and provide the persistence boundary used by Ticket 03 for Embedding activation.
- [ ] Encrypt API keys and accept updates without returning existing credentials. Validate Base URL input and provide a safe outbound request boundary for both Worker consumers.
- [ ] Verify via the public API that saving a candidate does not activate it, calls from other roles are rejected, credentials stay private, and concurrent selections leave one default. Use dedicated isolated data for the migration and concurrent-write checks.

## Comments

- Published as an implementation handoff. Acceptance checks are pending.
