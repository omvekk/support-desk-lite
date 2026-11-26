# 06: Initialize the first Admin through an interactive CLI

**What to build:** An operator can migrate a fresh full-business database, create its first Admin from a terminal, and sign in normally using the chosen credentials. This production setup can proceed without Demo Seed.

**Blocked by:** None (can start immediately)

**Status:** resolved

**Source:** [First Admin initialization](../spec.md#first-admin-initialization) and [deployment setup](../../../docs/deployment.md#4-执行迁移并按部署模式初始化).

- [x] With `BUSINESS_READ_ONLY=false` and a migrated target database, the operator can run the one-off command from the API package or from the deployed API runner with a terminal. It prompts for email, password, and password confirmation, with both password entries hidden and excluded from arguments and output.
- [x] Validate the existing credential rules, confirmation match, and case-insensitive email uniqueness across roles. The successful result is an Active Admin with the initial display name `Admin`. The account and Better Auth credential commit together, and the new Admin can sign in through the existing form and open authorized pages.
- [x] Demo Mode refuses initialization. Any existing Admin, including a Seed or Disabled Admin, yields a clear already-initialized outcome. Repeated runs preserve accounts, roles, credentials, and sessions. Preserve the public authentication entrypoints.
- [x] Verify the interactive entrypoint and durable outcomes against isolated PostgreSQL, including invalid input, mismatched confirmation, a duplicate email, and a failed write. Document and verify the migration, initialization, and startup order using the API runner. The scenario is a single operator initializing one database.

## Review

Implemented the interactive API runner command and documented the migration → Admin initialization → startup sequence for real business databases. Demo Seed remains the initialization path for writable showcase and public Demo databases.

- Verification: `lint` (pass; 15 existing warnings), `typecheck` (pass), full `test` (API 54 files/454 tests, Web 20/89, contracts 8/42; all passed), and `NEXT_PUBLIC_API_URL=http://localhost:4000 corepack pnpm build` (pass). The built API runner image initialized an Admin against a migrated temporary PostgreSQL database over a PTY; password entries stayed hidden, and unset mode/non-TTY runs were rejected. Integration coverage verified sign-in, Admin reads, invalid credentials, mismatch, cross-role email conflict, existing Active/Disabled Admins, repeat-run session preservation, and rollback after credential failure.
- Skipped: no production database migration or deployment cutover was run.
- 2026-11-26 follow-up: First Admin creation now calls transaction-bound Better Auth `api.createUser` without session headers instead of duplicating account and password writes. The isolated PostgreSQL integration passed 7/7, including normal sign-in and rollback; the complete API suite passed 456/456. Architecture and deployment guidance now separate the real-business CLI path from seeded showcase databases.
