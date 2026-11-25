# 05: Re-enable a Disabled Agent

**What to build:** An Admin can re-enable a Disabled Agent from Agent Management. The Agent can sign in again and receive future assignments while existing tickets follow their current assignment.

**Blocked by:** [04: Disable an Agent and release non-Closed tickets](04-disable-an-agent-and-release-tickets.md).

**Status:** ready-for-human

**Source:** [Agent Management Spec](../spec.md), especially User Story 28 and the re-enablement and session testing decisions. [Existing assignment and access rules](../../support-desk-mvp/issues/08-admin-assignment.md).

**Design references:** [Agent Management](../../../prototypes/agent-management.html) and [DESIGN](../../../DESIGN.md#客服管理原型). Use the row action and feedback when an account leaves the Disabled filter as interaction references. Verify session and assignment effects in the application test environment.

**Review setup:** Use an isolated API with Better Auth rate limiting temporarily disabled. Skip dedicated limiter tests. [Feature-wide review and merge requirements](../spec.md#review-and-merge-readiness)

- [x] An Active Admin in full-business mode can re-enable a Disabled Agent from Agent Management and see the account become Active. The API rejects unauthorized callers, non-Agent targets, and public read-only requests.
- [x] Keep the current account-list keyword and status filter after successful re-enablement. If the account leaves the filtered list, explain its absence in the success feedback.
- [x] After re-enablement, a fresh sign-in with the current credentials succeeds. Sessions revoked at disablement remain invalid. Eligibility for manual assignment and new-ticket Round Robin resumes immediately after re-enablement, and the operation preserves the Round Robin pointer.
- [x] Previously released tickets stay unassigned or retain their current Assignee if the Admin has since assigned them. Re-enablement creates no assignment changes or release events.
- [x] Verify the session and assignment outcomes through existing HTTP operations with isolated PostgreSQL. In the browser, verify the action on a Disabled row, pending or failure feedback, and the updated state in the filtered list using the existing bilingual UI patterns.
- [x] Include the re-enable operation in generated OpenAPI. Extend the account lifecycle description in [architecture](../../../docs/architecture.md) with the delivered session and assignment behavior on re-enablement.

**Review record:** Compared the Disabled row action and success feedback with the Agent Management prototype in English and Simplified Chinese at desktop and 390 × 844 narrow widths. The focused re-enable E2E passed with the isolated API limiter temporarily disabled, including pending/failure feedback, retry, preserved filters, and the Active-list action. The full Agent Management browser suite passed. The limiter override was removed after acceptance; Better Auth 1.7.14 source confirms its production default enables rate limiting. No dedicated limiter threshold or `429` test was run.

## Verification

- Focused Agent re-enable HTTP integration passed against isolated PostgreSQL, covering Admin/Agent/Customer/read-only authorization, role targets, disable→enable, old-session invalidation and fresh login, preserved ticket assignments/events, manual assignment, Round Robin eligibility and pointer, and idempotent retry.
- Full `corepack pnpm test` passed: API 442, contracts 42, and Web 85 tests (569 total).
- `corepack pnpm --filter @repo/web test:e2e e2e/agent-management.spec.ts` passed all 10 tests, including the re-enable Disabled-filter action, failure and success feedback, preserved filters, and bilingual behavior.
- `corepack pnpm lint`, `corepack pnpm typecheck`, and `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 API_INTERNAL_URL=http://127.0.0.1:4410 BUSINESS_READ_ONLY=false corepack pnpm build` passed. Lint reports 15 existing warnings in Knowledge calibration files.
- Better Auth 1.7.14's `create-context.mjs` sets `rateLimit.enabled` to `options.rateLimit?.enabled ?? isProduction`; `createAuth` has no limiter override. The isolated API's temporary limiter setting was restored after acceptance. No dedicated limiter threshold or `429` tests were run.
- Isolated PostgreSQL/Redis test services were stopped and removed after verification. The temporary prototype browser session, static server, and Playwright result artifacts were also cleaned up.
