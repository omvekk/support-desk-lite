# Support Desk Lite Agent Management Spec

Status: resolved

The [Demo Mode follow-up](../demo-mode/spec.md#deployment-and-access) supersedes the full-business-only restriction on Agent Management reads. The access and test decisions below describe the original delivery.

## Problem Statement

Admins need to onboard and manage Agents without changing account records outside Support Desk Lite. When an Agent is disabled, the Admin needs to find and take responsibility for the Agent's unfinished tickets. Today, disabling an account blocks access and future assignments, but the existing tickets still need to be transferred or unassigned individually.

## Solution

Provide an Admin-only Agent Management view in full-business mode. Admins can find Agents by name, login email, or account status. They can create an Agent, update their details and credentials, and enable or disable the account.

Disabling an Agent releases all of their non-Closed tickets into the existing unassigned list. An Admin can handle those tickets directly or manually assign them to an Active Agent. Each affected ticket records an internal Ticket Event for the handoff. The disable confirmation explains the effect, and the success message gives the actual number released and a way to open the unassigned list.

## User Stories

1. As an Admin, I want a single Agent Management entry in the Support Desk, so that I can manage the Agents who handle tickets.
2. As an Admin, I want to see each Agent's name, login email, and account status, so that I can identify the right account before acting.
3. As an Admin, I want the list to show Active and Disabled Agents by default, so that I can find current and former members of the team.
4. As an Admin, I want to search by part of a name or login email, so that I can find an account without entering the full value.
5. As an Admin, I want email search to ignore case, so that capitalization does not prevent me from finding the account.
6. As an Admin, I want to combine keyword search with an Active or Disabled filter, so that I can narrow the list to the accounts I need.
7. As an Admin, I want to create an Agent with a name, login email, and initial password, so that the Agent can start work immediately.
8. As a newly created Agent, I want to sign in with the credentials my Admin gives me, so that I can begin receiving and handling tickets.
9. As an Admin, I want to correct an Agent's name, so that current and historical views display the correct name for the same person.
10. As an Agent, I want my session to remain valid after a name correction, so that the correction does not interrupt my work.
11. As an Admin, I want to update an Agent's login email, so that the Agent can sign in with the new address as soon as the change succeeds.
12. As an Admin, I want to set a replacement password, so that I can restore access when an Agent loses their credentials.
13. As an Agent, I want my old sessions to end when my login email or password is changed, so that subsequent access uses the updated credentials.
14. As an Admin, I want to edit a Disabled Agent's details and reset their password, so that I can prepare the account before enabling it.
15. As an Admin, I want the same login email to belong to only one account across all roles and statuses, so that sign-in always identifies one account.
16. As an Admin, I want the disable confirmation to explain which tickets will be released, so that I can decide whether to proceed.
17. As an Admin, I want disablement and ticket release to succeed together, so that a failed release leaves the Agent Active and the handoff incomplete.
18. As an Admin, I want a disabled account to lose all sessions and assignment eligibility immediately, so that it cannot keep accessing work or receive new work.
19. As an Admin, I want every non-Closed ticket the Agent currently holds to become unassigned, so that I can take over the full set of outstanding work.
20. As an Admin, I want released tickets to keep their current status, so that a handoff does not change where each ticket is in its lifecycle.
21. As an Admin, I want Closed tickets to retain their original Assignee, so that closed work preserves its assignment history.
22. As an Admin, I want to see how many tickets were actually released and open the unassigned list from the success feedback, so that I can begin the handoff.
23. As an Admin, I want to handle unassigned tickets directly or manually assign them to another Active Agent, so that I can choose the right handoff for each ticket.
24. As a support user with access to a released ticket, I want to see who triggered the release and why, so that I can understand its assignment history.
25. As a Customer, I want to see the current Assignee or unassigned state without internal account details, so that the ticket view gives me the assignment information I need.
26. As a Customer, I want to submit a ticket even when there are zero Active Agents, so that the Admin can still receive and handle my request.
27. As an Admin, I want to disable the last Active Agent, so that an account can be taken out of service whenever needed.
28. As a re-enabled Agent, I want to sign in again and become eligible for future assignments, so that I can resume work without disturbing tickets already handed off.
29. As an Admin, I want to handle legacy assignments to Agents who were already Disabled using the existing ticket controls, so that upgrading leaves the handoff timing up to me.
30. As an Agent using the ordinary Support Desk, I want the navigation to contain the features I can use, so that account administration stays with the Admin.
31. As a user signing in to a full-business deployment, I want a blank sign-in form, so that I can enter the credentials for my own account.
32. As a visitor to the public read-only Demo, I want to keep using the existing demo sign-in cards, so that I can explore the application as before.
33. As an Admin using either supported language, I want understandable account states, actions, and feedback at desktop and narrow widths, so that I can manage Agents in my usual workspace.

## Implementation Decisions

### Better Auth Admin plugin and business transaction boundaries

- Use the repository-locked Better Auth 1.7.14 Admin plugin for Agent account operations wherever its public server methods preserve this Spec. Keep the existing Hono business routes and API-local CASL authorization as the application boundary; keep raw Better Auth plugin HTTP endpoints outside the public authentication allowlist.
- Use the Admin plugin's native user `role`, `banned`, `banReason`, and `banExpires` fields and its configured `roles` mechanism instead of parallel application-defined account fields. Keep the product's fixed `admin` / `agent` / `customer` role set and CASL business rules; expose Active / Disabled as a Support Desk projection of the plugin's `banned` value.
- Evaluate the Admin plugin's public server methods individually for listing, creation, profile editing, password reset, session revocation, disablement, and re-enablement. Support the Agent-only projection, cross-role email uniqueness, combined name/email and status filters, and other Support Desk rules in the application where the plugin does not provide them.
- Preserve the session contract: a name-only edit leaves sessions valid; an email change or password reset revokes all existing sessions. Disablement must commit the account status change, session revocation, release of every non-Closed ticket, and internal Ticket Events together or roll all of them back.
- Remove the advisory lock, dedicated lock pool, sign-in serialization, retry/backoff behavior, and supporting code that were added only for in-flight sign-in races. Preserve the existing feature delivery records for Tickets 01–06.
- If Better Auth 1.7.14's public methods and supported hooks or adapter extensions cannot satisfy a required behavior, record the exact version source and minimal verification evidence before asking how that behavior should be connected; do not silently weaken the Spec.

### Access and account identity

- Agent Management is available to authenticated Active Admins in full-business mode. The Admin entry, direct page access, list and filter requests, and all mutations follow that boundary. The API enforces it for every request, including direct calls from an Agent, a Customer, or an Admin in the public read-only Demo.
- Target accounts have the fixed Agent role. The API accepts management actions only for that role, including when the requester supplies an Admin or Customer account identifier directly. Account edits keep the same identity and historical references.
- Create an Active Agent from a name, login email, and initial password. Admins deliver credentials through their internal channel. The Agent can sign in directly with those credentials and is immediately eligible for new-ticket Round Robin and manual assignment.
- Allow an Admin to update the name and login email and set a replacement password on either an Active or Disabled Agent. A profile edit keeps the account status. Passwords are write-only in the management interface and its responses. Use the existing authentication and credential handling for password storage and validation.
- Enforce login email uniqueness across roles and statuses, including Disabled accounts. Reject a duplicate without partially applying the edit. An Admin can free an address by changing the original account's email first.
- The account list shows name, login email, and status. Match a keyword against either name or login email using partial matching, with case-insensitive email matching. Combine the keyword with the label-only All, Active, or Disabled status filters, and default to All. Use the current account values for search and display. Use a table at desktop widths and a single-column list at narrow widths, with each account's name, login email, status, and actions directly visible.
- After successful creation, clear the keyword, select All, and highlight the new account. Keep the current filters after editing, disabling, or re-enabling an account. If the account no longer matches, explain its absence in the action feedback.
- A name-only edit keeps existing sessions valid. Ticket author and assignee displays continue to read the referenced account's current name, including for past Public Replies and Ticket Events. An email change or password reset takes effect on success and invalidates all existing sessions for the target Agent. Subsequent sign-in uses the current credentials.

### Disablement, handoff, and re-enablement

- The disable confirmation explains that all tickets currently assigned to the Agent will be unassigned if they are still non-Closed. On success, report the actual number released, including zero, and provide a link to the existing unassigned ticket list.
- A successful disable operation changes the account to Disabled, revokes all of its sessions, and releases every ticket it currently owns in Open, In Progress, Waiting Customer, or Resolved. Closed tickets keep their Assignee. The released tickets keep their lifecycle state and content.
- Commit the status change, session revocation, assignment changes, and associated internal Ticket Events as one operation. A failed operation leaves the account, sessions, assignments, and events as they were. Coordinate with concurrent new-ticket Round Robin, manual assignment, and closure so that the disable operation cannot leave newly assigned non-Closed tickets with the Disabled Agent, clear a different Agent's assignment, or change an already Closed ticket. Repeated requests for an already completed disable must not duplicate Ticket Events.
- The internal Ticket Event identifies the Admin, the former Assignee, and account disablement as the reason. Keep the existing staff activity semantics for assignment changes. Customer views can show the resulting Assignee or unassigned state. Internal events, disablement details, and account credentials remain private, and the release does not advance Customer activity time.
- Disabled Agents cannot sign in, use previous sessions, or receive automatic or manual assignments. Every released ticket joins the existing unassigned list. Admins can handle it directly or assign it to an Active Agent. Neither release nor re-enablement advances the new-ticket Round Robin pointer.
- The last Active Agent can be disabled. With no Active Agents, Customer submissions still create Open, unassigned tickets through the normal flow.
- Re-enablement restores the account's ability to sign in and participate in future automatic and manual assignments. The Agent must sign in again. Previously released tickets follow their current assignments and remain available to Admin through the existing workflow.
- Legacy assignments to Agents already Disabled at upgrade remain where they are. Admins can use the existing non-Closed assignment controls to handle those tickets.

### Application boundaries and deployment modes

- Retain the existing Hono API, shared request and response contracts, typed Web RPC client, and API-local CASL authorization. Add explicit Agent Management actions, API contracts, and errors at the business route boundary. Better Auth continues to own authentication and credentials. The existing fixed-role model and restrictions on public authentication endpoints still apply.
- Full-business sign-in starts with empty email and password inputs and uses the existing role destinations and session flow. Preset Agent accounts in that mode are manageable under the same rules. The public read-only Demo keeps the existing demo cards and sign-in behavior. Determine management access from the server's deployment mode.
- Use the existing Support Desk shell and bilingual design conventions for the entry, list, errors, and form feedback. Verify account actions through the ordinary UI and refresh the affected account and ticket views after successful changes. Use the [current prototype map](#current-prototype-map) for UI references and verify business outcomes in the application test environment.

## Testing Decisions

- Use the existing HTTP integration seam with real, isolated PostgreSQL for the account, authorization, session, and assignment rules. Assert public API results and durable business outcomes. Use Playwright only for the representative flows a user can observe through the normal pages. Existing identity and Disabled-session, ticket assignment and lifecycle, Overview, and login tests are the prior art.
- At the HTTP seam, verify Active Admin access in full-business mode, denial for Agent and Customer callers, denial in public read-only mode, and rejection of management actions targeting other roles. Verify list defaults, combined filters and partial matching, mixed-case email search, and absence of credential material in reads. Use actual Agent sign-ins to verify creation, edits, duplicate email rejection across roles and statuses, session invalidation after an email or password change, and session preservation after a name-only edit.
- Exercise disablement against fixtures covering all ticket states, tickets held by another Agent, and multiple existing sessions. Verify actual release count, unchanged ticket lifecycle states, Closed assignment preservation, internal Ticket Event visibility, Customer activity isolation, and the ability of an Admin to handle and manually assign a released ticket. Cover zero releases, a failed release with rollback, and controlled races with ticket creation, assignment, and closure.
- Verify the last-Agent case through ordinary Customer creation. After re-enablement, check that the released backlog stays in its current assignment state, previous sessions remain invalid, fresh sign-in succeeds, and assignment eligibility resumes immediately. Include both manual assignment and new-ticket Round Robin, along with the existing manual handling of a legacy Disabled Assignee.
- In the browser, verify the Admin entry, list filters, creation and editing feedback, disable confirmation, actual release count, and navigation to the unassigned list. Cover a representative Agent sign-in with no management entry and verify full-business and public read-only sign-in behavior. Use existing shell and login references for desktop and narrow views in English and Simplified Chinese. Use project-standard checking commands when implementing the feature.

### Review and merge readiness

- Before running the application for manual review, ticket implementation review, or automated verification of this feature, disable Better Auth rate limiting on the isolated test API. Keep real sign-in, credential, session, account-status, and authorization checks in the relevant journeys. [Isolated test setup](../../docs/environment.md#客服管理评审与测试)
- Rely on Better Auth's built-in limiter. Skip dedicated rate-limit tests, including threshold and `429` assertions and waits for the rate-limit window. This applies after restoration as well.
- Once feature acceptance and review checks pass, restore Better Auth rate limiting before merge. Verify through configuration inspection that the merge candidate enables the limiter for both deployed modes and carries no temporary override. [Deployment verification](../../docs/deployment.md#6-启动和验证)

## Out of Scope

- Management of Admin or Customer accounts, Agent self-service account editing, account deletion, public registration, and configurable roles or permissions.
- Automatic reassignment of released work, Agent self-claim, and upgrade-time cleanup of legacy assignments.
- An estimated release count in the disable confirmation, bulk account administration, and account-level operation history.
- Account counts in status filters and aggregate account counts in the list footer.
- Email invitation and credential-delivery flows within the application.

## Current Prototype Map

Use the [shared design guidance](../../DESIGN.md#客服管理原型) and compare the mapped pages in English and Simplified Chinese at desktop and narrow widths.

| Flow | HTML references | Tickets |
| --- | --- | --- |
| Account list, search, filtering, profile and credential forms, and re-enablement feedback | [Agent Management](../../prototypes/agent-management.html) | [01](issues/01-view-and-filter-agent-accounts.md), [02](issues/02-create-an-active-agent.md), [03](issues/03-edit-agent-details-and-credentials.md), [05](issues/05-re-enable-a-disabled-agent.md) |
| Disable confirmation, actual release feedback, unassigned list, and internal Ticket Event | [Agent Management](../../prototypes/agent-management.html), [staff ticket list](../../prototypes/desk-tickets.html), [staff ticket detail](../../prototypes/desk-ticket-detail.html) | [04](issues/04-disable-an-agent-and-release-tickets.md) |
| Full-business form and public read-only Demo cards | [Full-business sign-in](../../prototypes/login-full.html), [public Demo sign-in](../../prototypes/login.html), [Support Desk Overview](../../prototypes/desk-overview.html) | [06](issues/06-use-deployment-appropriate-sign-in.md) |

Use the HTML for layout, form interaction, and feedback. The shared scripts simulate roles, release counts, and a representative ticket handoff. Verify direct access, all lifecycle states, credentials, sessions, and durable assignments at the existing application and API seams. The two HTML sign-in references map to the same application sign-in route.

## Further Notes

- This feature extends the MVP's preset-only account model with Admin management of Agent accounts and adds release on disablement. It keeps the authorization ADR's fixed roles and API enforcement. The original manual assignment behavior still applies after release and to existing legacy assignments. [MVP account status and assignment rules](../support-desk-mvp/spec.md#account-status) · [CASL authorization ADR](../../docs/adr/0002-api-local-casl-authorization.md) · [Domain glossary](../../GLOSSARY.md)
- Demo initialization is a one-time operation for a deployment. Implementation and review use that assumption.
- Prior delivery records cover the current identity and session boundary, assignment behavior, lifecycle, Admin unassigned view, and sign-in. [Identity](../support-desk-mvp/issues/02-demo-identity-and-access.md) · [Creation and Round Robin](../support-desk-mvp/issues/03-create-and-assign-ticket.md) · [Lifecycle](../support-desk-mvp/issues/07-ticket-lifecycle.md) · [Assignment](../support-desk-mvp/issues/08-admin-assignment.md) · [Overview](../support-desk-mvp/issues/15-overview.md) · [Login navigation](../support-desk-mvp/issues/18-login-navigation.md)
