# 07: Use Better Auth Admin for Agent management

**What to build:** Align Agent account management with the repository-locked Better Auth 1.7.14 Admin plugin while preserving the delivered Support Desk business behavior.

**Blocked by:** [01: View and filter Agent accounts as Admin](01-view-and-filter-agent-accounts.md), [02: Create an Active Agent](02-create-an-active-agent.md), [03: Edit Agent details and reset credentials](03-edit-agent-details-and-credentials.md), [04: Disable an Agent and release non-Closed tickets](04-disable-an-agent-and-release-tickets.md), and [05: Re-enable a Disabled Agent](05-re-enable-a-disabled-agent.md). These tickets are resolved; their delivery records remain unchanged.

**Status:** resolved

**Source:** [Agent Management Spec](../spec.md), especially the account identity, session, disablement, handoff, and application-boundary decisions.

**Review setup:** Use an isolated API with Better Auth rate limiting temporarily disabled. Skip dedicated limiter tests. [Feature-wide review and merge requirements](../spec.md#review-and-merge-readiness)

- [x] Enable the Better Auth Admin plugin at the locked version 1.7.14. Keep Agent business actions in the existing Hono routes, keep API-local CASL authorization, and keep the public Better Auth HTTP allowlist limited to the existing sign-in, sign-out, and session-check endpoints.
- [x] Verify the Admin plugin's public server method and the remaining Support Desk-owned rules separately for listing, creating, editing, password reset, session revocation, disabling, and re-enabling Agents. Keep role targeting, deployment-mode authorization, email uniqueness, list filtering/projection, and ticket handoff behavior consistent with the Spec.
- [x] Preserve session behavior: a name-only edit keeps existing sessions; changing the login email or resetting the password revokes every existing session.
- [x] Preserve disablement atomicity: account status, session revocation, release of all non-Closed tickets, and internal Ticket Events commit together or roll back together. Keep Closed assignments and ticket state/content unchanged.
- [x] Remove the advisory lock, dedicated lock pool, sign-in serialization, retry/backoff behavior, and supporting tests/configuration that exist only for in-flight sign-in races. Retain the existing assignment and ticket-lifecycle concurrency protections required by the Spec.
- [x] Run the relevant integration and browser coverage, then `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, and `corepack pnpm build`. Skip Better Auth rate-limit-specific tests as required by the Spec.
- [x] The locked Better Auth APIs and supported transaction adapter use satisfy the required behaviors; no human direction is needed. Preserve Tickets 01–06 unchanged.

**Review record:** Better Auth 1.7.14's Admin plugin owns the fixed `role` field and native `banned`, `banReason`, `banExpires`, and `session.impersonatedBy` fields. Its `roles`/access-control configuration grants only the Admin capabilities used by this product; Agent and Customer role values use the plugin's user access-control role. Existing `adminRoles` and `defaultRole` remain explicit. The database migration moves the old role enum to text, maps old Disabled status to `banned`, adds the native Admin fields, and retains case-insensitive email uniqueness.

- Listing remains a Support Desk query because the plugin's `listUsers` API cannot combine the Agent-only projection with this Spec's name-or-email keyword and status filters. The Hono route returns no credential data.
- Creation uses `auth.api.createUser` with `role: 'agent'`; the app owns normalized cross-role email checks and API error mapping.
- Name/email edits use `auth.api.adminUpdateUser`; an email change additionally uses `auth.api.revokeUserSessions`. Password reset uses `auth.api.setUserPassword` followed by `auth.api.revokeUserSessions`. These calls use an Admin-authenticated Hono request and a Better Auth instance backed by the same Drizzle transaction. A name-only edit does not revoke sessions.
- Disable uses `auth.api.banUser`, which applies the plugin-native banned state and revokes sessions, in the same transaction as Support Desk locks, release of every non-Closed ticket, and internal Ticket Events. Re-enable uses `auth.api.unbanUser`; app logic keeps authorization, Agent target checks, idempotence, handoff, assignment eligibility, and event semantics.
- The Hono route, CASL access checks, deployment-mode denial, and public Better Auth HTTP allowlist remain the application boundary. No Admin plugin raw management endpoint is added to the allowlist.
- Removed the login-race advisory lock pool, sign-in serialization, retry/backoff path, and their dedicated code. Ticket assignment and lifecycle concurrency tests continue to use deterministic database gates for their own business races.

**Initial Ticket 07 verification:** Better Auth dependency is 1.7.14. `corepack pnpm lint` completed with no errors and 15 existing Knowledge-module warnings. `corepack pnpm typecheck`, `corepack pnpm test` (API 448, Web 89, contracts 42; 579 total), and the production `corepack pnpm build` passed. The full Agent Management Playwright suite passed all 11 tests; the public read-only Admin test also passed against a separately configured read-only API/Web run. Better Auth rate limiting was disabled only for isolated API test instances and browser verification, then restored by removing the production override; no dedicated limiter test was run.

**Final-review correction:** Disabled → Active now calls `auth.api.revokeUserSessions` before `auth.api.unbanUser` through the same transaction-scoped Auth instance. The legacy-session regression preserves a live Cookie while marking the fixture banned, verifies `/api/v1/me` returns 401 both before and after re-enablement, verifies fresh credentials sign in successfully, and verifies an idempotent enable leaves that fresh session valid. Removed the two out-of-scope disable-versus-field-update and disable-versus-note ordering tests; Round Robin, manual assignment, closure, and rollback coverage remain. Corrected the architecture response description to include `id` and `status` while omitting credentials.

Final checks passed: the six focused Agent/auth HTTP integration files passed 37 tests; `corepack pnpm test` passed API 447, Web 89, and contracts 42 tests (578 total); `corepack pnpm typecheck` and production `corepack pnpm build` passed; `corepack pnpm lint` exited 0 with 15 existing Knowledge-module warnings; Drizzle `db:check` passed. Browser E2E was not rerun for this correction; the prior 11/11 Agent Management E2E and read-only-mode check remain the most recent browser results. No dedicated rate-limit test was run.
