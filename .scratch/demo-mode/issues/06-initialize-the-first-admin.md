# 06: Initialize the first Admin through an interactive CLI

**What to build:** An operator can migrate a fresh full-business database, create its first Admin from a terminal, and sign in normally using the chosen credentials. This production setup can proceed without Demo Seed.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Source:** [First Admin initialization](../spec.md#first-admin-initialization) and [deployment setup](../../../docs/deployment.md#4-执行迁移并初始化演示数据).

- [ ] With `BUSINESS_READ_ONLY=false` and a migrated target database, the operator can run the one-off command from the API package or from the deployed API runner with a terminal. It prompts for email, password, and password confirmation, with both password entries hidden and excluded from arguments and output.
- [ ] Validate the existing credential rules, confirmation match, and case-insensitive email uniqueness across roles. The successful result is an Active Admin with the initial display name `Admin`. The account and Better Auth credential commit together, and the new Admin can sign in through the existing form and open authorized pages.
- [ ] Demo Mode refuses initialization. Any existing Admin, including a Seed or Disabled Admin, yields a clear already-initialized outcome. Repeated runs preserve accounts, roles, credentials, and sessions. Preserve the public authentication entrypoints.
- [ ] Verify the interactive entrypoint and durable outcomes against isolated PostgreSQL, including invalid input, mismatched confirmation, a duplicate email, and a failed write. Document and verify the migration, initialization, and startup order using the API runner. The scenario is a single operator initializing one database.
