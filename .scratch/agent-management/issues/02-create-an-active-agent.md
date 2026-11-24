# 02: Create an Active Agent

**What to build:** An Admin can add an Agent with a name, login email, and initial password. The new Agent can sign in with the credentials the Admin delivers and immediately receive tickets.

**Blocked by:** [01: View and filter Agent accounts as Admin](01-view-and-filter-agent-accounts.md).

**Status:** ready-for-agent

**Source:** [Agent Management Spec](../spec.md), especially User Stories 7, 8, and 15. [Identity and sign-in](../../support-desk-mvp/issues/02-demo-identity-and-access.md) · [New-ticket Round Robin](../../support-desk-mvp/issues/03-create-and-assign-ticket.md) · [Manual assignment](../../support-desk-mvp/issues/08-admin-assignment.md).

**Design references:** [Agent Management](../../../prototypes/agent-management.html) and [DESIGN](../../../DESIGN.md#客服管理原型). Open the Add agent dialog to inspect field and submit feedback. Use the mock save-failure scenario to inspect retry behavior and the application's authentication rules for validation. Verify credential handling, email uniqueness, and assignment in the application test environment.

**Review setup:** Use an isolated API with Better Auth rate limiting temporarily disabled. Skip dedicated limiter tests. [Feature-wide review and merge requirements](../spec.md#review-and-merge-readiness)

- [ ] From Agent Management, an Admin can enter a name, login email, and initial password and submit once while the request is pending. The saved account appears as an Active Agent. The initial password is accepted as an input and omitted from responses and later reads.
- [ ] After successful creation from a filtered list, clear the keyword, select All, and highlight the new Agent in the list.
- [ ] The API enforces the Active Admin and full-business mode boundary. Creation assigns the fixed Agent role and Active status. Login email uniqueness applies across all roles and statuses.
- [ ] Duplicate emails, including emails owned by Disabled accounts, produce actionable feedback and leave no partial account or credential. Invalid form values and request failures have localized feedback that allows correction or retry.
- [ ] Verify through actual sign-in that the new Agent can use the initial credentials. Verify through normal assignment operations that the new account is immediately eligible for manual assignment and new-ticket Round Robin.
- [ ] Cover creation, server authorization, duplicate rejection, and sign-in/assignment outcomes at the existing HTTP integration seam with isolated PostgreSQL. Verify the successful creation form, pending state, and correction feedback in the browser with the existing bilingual UI conventions.
- [ ] Include the creation operation in generated OpenAPI. Update the Admin definition in the [glossary](../../../GLOSSARY.md) to reflect management of Agent accounts. Update the account initialization guidance in [deployment](../../../docs/deployment.md) to describe Admin-created Agents in full-business mode and one-time Demo initialization.
