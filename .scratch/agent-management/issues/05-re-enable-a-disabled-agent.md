# 05: Re-enable a Disabled Agent

**What to build:** An Admin can re-enable a Disabled Agent from Agent Management. The Agent can sign in again and receive future assignments while existing tickets follow their current assignment.

**Blocked by:** [04: Disable an Agent and release non-Closed tickets](04-disable-an-agent-and-release-tickets.md).

**Status:** ready-for-agent

**Source:** [Agent Management Spec](../spec.md), especially User Story 28 and the re-enablement and session testing decisions. [Existing assignment and access rules](../../support-desk-mvp/issues/08-admin-assignment.md).

**Design references:** [Agent Management](../../../prototypes/agent-management.html) and [DESIGN](../../../DESIGN.md#客服管理原型). Use the row action and feedback when an account leaves the Disabled filter as interaction references. Verify session and assignment effects in the application test environment.

**Review setup:** Use an isolated API with Better Auth rate limiting temporarily disabled. Skip dedicated limiter tests. [Feature-wide review and merge requirements](../spec.md#review-and-merge-readiness)

- [ ] An Active Admin in full-business mode can re-enable a Disabled Agent from Agent Management and see the account become Active. The API rejects unauthorized callers, non-Agent targets, and public read-only requests.
- [ ] Keep the current account-list keyword and status filter after successful re-enablement. If the account leaves the filtered list, explain its absence in the success feedback.
- [ ] After re-enablement, a fresh sign-in with the current credentials succeeds. Sessions revoked at disablement remain invalid. Eligibility for manual assignment and new-ticket Round Robin resumes immediately after re-enablement, and the operation preserves the Round Robin pointer.
- [ ] Previously released tickets stay unassigned or retain their current Assignee if the Admin has since assigned them. Re-enablement creates no assignment changes or release events.
- [ ] Verify the session and assignment outcomes through existing HTTP operations with isolated PostgreSQL. In the browser, verify the action on a Disabled row, pending or failure feedback, and the updated state in the filtered list using the existing bilingual UI patterns.
- [ ] Include the re-enable operation in generated OpenAPI. Extend the account lifecycle description in [architecture](../../../docs/architecture.md) with the delivered session and assignment behavior on re-enablement.
