# 01: View and filter Agent accounts as Admin

**What to build:** An Admin can open Agent Management in the full-business Support Desk and find an Agent by name, login email, or account status.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

**Source:** [Agent Management Spec](../spec.md), especially User Stories 1–6, 30, and 33. [Delivered identity and session boundary](../../support-desk-mvp/issues/02-demo-identity-and-access.md).

**Design references:** [Agent Management](../../../prototypes/agent-management.html), [Support Desk Overview shell](../../../prototypes/desk-overview.html), and [DESIGN](../../../DESIGN.md#客服管理原型). Use the HTML for navigation, list and filter interactions, and feedback examples. Verify direct access and the role and mode boundary in the application test environment.

**Review setup:** Use an isolated API with Better Auth rate limiting temporarily disabled. Skip dedicated limiter tests. [Feature-wide review and merge requirements](../spec.md#review-and-merge-readiness)

- [ ] An authenticated Active Admin in full-business mode can open the Agent Management entry and see the name, login email, and Active or Disabled status of each Agent. The list contains only Agents and exposes no credential material.
- [ ] Agent and Customer accounts lack access through navigation, a direct page URL, and API requests. In the public read-only Demo, Agent Management is unavailable even to an Admin. Verify server enforcement independently of the visible entry.
- [ ] A keyword matches part of either the name or login email. Email matching ignores case. The status filter offers the labels All, Active, and Disabled, defaults to All, and combines with the keyword. Clearing the keyword restores the results for the selected status. The filters and list footer omit account counts.
- [ ] Use a table at desktop widths and a single-column list at narrow widths. Each narrow-screen row shows name, login email, status, and actions without requiring horizontal scrolling.
- [ ] In English and Simplified Chinese, verify the navigation entry throughout the shared Support Desk shell, the list and filter controls, and the loading, empty, and recoverable error states at desktop and narrow widths. Verify both an empty directory and a search with no matches.
- [ ] Use HTTP integration tests with isolated PostgreSQL for role and mode boundaries, response data, and filter combinations. Use a focused browser journey for Admin navigation and filtering and verify that the entry is absent for an ordinary Agent.
- [ ] Document the delivered Web and API ownership and the Admin and deployment-mode boundary in [architecture](../../../docs/architecture.md). Align the directory boundaries in [AGENTS](../../../AGENTS.md) if the implementation introduces a new feature or API module. Include the list operation in generated OpenAPI. Record the delivered entry, list and filters, and applicable verification references in [DESIGN](../../../DESIGN.md#当前原型与验收).
