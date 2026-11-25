# 03: Edit Agent details and reset credentials

**What to build:** An Admin can correct an Agent's name or login email and set a replacement password on an Active or Disabled account. Credential changes take effect immediately and require a fresh sign-in.

**Blocked by:** [01: View and filter Agent accounts as Admin](01-view-and-filter-agent-accounts.md).

**Status:** ready-for-human

**Source:** [Agent Management Spec](../spec.md), especially User Stories 9–15. [Identity and session behavior](../../support-desk-mvp/issues/02-demo-identity-and-access.md) · [Assignment history](../../support-desk-mvp/issues/08-admin-assignment.md).

**Design references:** [Agent Management](../../../prototypes/agent-management.html) and [DESIGN](../../../DESIGN.md#客服管理原型). Use the separate Edit and Reset password dialogs as interaction references. Use the application's authentication rules for validation and verify session effects at the existing application seams.

**Review setup:** Use an isolated API with Better Auth rate limiting temporarily disabled. Skip dedicated limiter tests. [Feature-wide review and merge requirements](../spec.md#review-and-merge-readiness)

- [x] An Admin can edit the name and login email or set a replacement password for an Active or Disabled Agent. Edits preserve the account's identity, references, role, and status. The form leaves the replacement password blank until supplied and never returns existing credential material.
- [x] Only an Active Admin in full-business mode can submit these changes. Direct requests targeting an Admin or Customer account are rejected. An email already held by another account of any role or status is rejected without partially applying the edit or revoking sessions.
- [x] After a name-only edit, list search and display use the new name. Current and historical author and Assignee displays use that name for the same account. Existing sessions remain valid.
- [x] Keep the current keyword and status filter after a successful edit. If the updated fields take the account out of the current results, explain its absence in the success feedback.
- [x] A successful login email change or password reset invalidates every session belonging to the affected Agent. For an Active Agent, updated credentials work on the next sign-in and superseded credentials fail. Edits to a Disabled Agent leave the account Disabled.
- [x] Exercise permissions, duplicate-email behavior, history display, and multiple sessions through the existing HTTP integration seam with isolated PostgreSQL. Verify representative edit and reset feedback through the browser using the existing English and Simplified Chinese patterns.
- [x] Include the delivered edit and reset operations in generated OpenAPI. Document the credential-change session boundary and the name-only behavior in [architecture](../../../docs/architecture.md).

## Verification

- `corepack pnpm test` passed: 433 API tests, 42 contracts tests, and 85 Web tests. The focused Agent edit HTTP integration passed 8/8 after the final name-search assertion.
- Representative Playwright journeys passed 2/2: edit and password reset with bilingual feedback, and the responsive bilingual Agent directory at desktop and narrow widths.
- `corepack pnpm lint` and `corepack pnpm typecheck` passed. Biome reported 15 existing warnings in unrelated Knowledge calibration files.
- `corepack pnpm build` passed for API, contracts, DB, and Web with the required Web environment variables.
- Better Auth rate limiting has no temporary override; the installed Better Auth default enables it in production. The isolated PostgreSQL and Redis services were recreated and migrations applied after browser verification.
