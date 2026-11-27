# Support Desk Lite Demo Mode

Status: Implemented on `feature/demo-mode`; Tickets 01–07 are resolved and final code review findings are fixed.

## Problem Statement

The public deployment is a portfolio and case-study showcase. It currently hides or disables many business controls, and even an Admin cannot open Agent Management. Visitors can see some records but cannot explore how the application handles work. A fresh full-business deployment also needs a way to establish its own Admin credentials independently of the fictional Seed accounts.

## Solution

Demo Mode exposes the pages, data, and controls appropriate to the signed-in role and the current business state. Visitors can prepare an action in the same forms and dialogs as in full-business mode. At the point the action would write business data or run AI, the Web app explains that the action is unavailable in Demo Mode. The API independently enforces the deployment restriction.

This follow-up supersedes the hide-or-disable guidance in the [MVP deployment policy](../support-desk-mvp/spec.md#public-read-only-demo-and-full-business-mode) and the full-business-only read rule in the [Agent Management Spec](../agent-management/spec.md#access-and-account-identity).

## Implementation Decisions

### Deployment and access

- Continue using `BUSINESS_READ_ONLY=true` for Demo Mode and `false` for full-business mode. With writes enabled, authorized actions execute through the ordinary API and persist their results. The Web app uses the capability returned by `/api/v1/me` for authenticated interactions.
- Seeded deployments use the same account definitions and authentication flow in either mode. Demo Mode shows the existing sign-in cards and prefill. Full-business mode starts with a blank form and accepts valid credentials for existing accounts, including Seed accounts or the Admin created by the initialization CLI. Switching the flag applies the new write policy to the accounts and records already in the configured database.
- Active Admins can reach Agent Management through navigation or a direct link and use the normal list and filter API in both modes. The Agent directory shows the existing Agent-only projection of name, login email, and status. Agent and Customer callers remain forbidden. Account mutations and credential changes require full-business mode.
- Apply the same role, resource, and lifecycle checks to displayed controls as in full-business mode. For example, a Closed Ticket remains closed to replies, an Agent can only open Tickets in their assigned scope, and a Knowledge Article still needs a saved version before it can be published.
- Keep the API as the authoritative write boundary. A direct request for an otherwise permitted business mutation is rejected in Demo Mode through the applicable read-only error contract. Login and logout can still write authentication sessions. Analysis and indexing cannot enqueue or run, and real generation and embedding calls remain blocked, including for previously queued jobs.

### First Admin initialization

- For a fresh full-business deployment with real data, migrate the target database, run the Admin initialization CLI, then start the application. Writable showcase databases and public Demo databases use Demo Seed to create their fictional accounts and fixtures; do not run the Admin CLI before seeding the same showcase database.
- Require an interactive terminal and `BUSINESS_READ_ONLY=false`. Prompt for a login email, a password, and confirmation of that password. Hide both password entries, validate against the existing account credential rules, and show a clear failure if they differ. Assign `Admin` as the initial display name and fix the account role to `admin`. Read the password from the interactive prompt and keep it out of arguments, output, and logs.
- Use the database and Better Auth configuration of the target API deployment. Run the command as an explicit one-off operation from the API package or its runner image. Account initialization needs PostgreSQL with the existing migrations applied. The new Active Admin signs in through the usual email/password flow.
- Check for any existing Admin, including a Seed or Disabled Admin, and report that initialization has already been done. Preserve existing accounts, roles, credentials, and sessions. Reject a login email in use by any account under the existing case-insensitive uniqueness rule. Commit the Admin and password credential together so a failed write leaves no partial account.
- Keep initialization within the operator CLI and preserve the existing public authentication allowlist. Use the repository's Better Auth credential handling and existing database transaction boundary.

### Interaction and feedback

- Provide a single mode indicator in the shared authenticated navigation for the Customer Portal and Support Desk. Use `演示模式` and `Demo Mode`. Replace redundant page-level Demo notices with that indicator. Use the interaction-specific feedback placement in [DESIGN](../../DESIGN.md#演示模式交互).
- Keep navigation, authorized reads, filtering, pagination, refresh, and language switching functional. Let visitors open creation and editing forms, prepare local drafts, preview articles, insert available AI suggestions into an unsent reply, and open confirmation dialogs.
- Intercept the action at the final click or keyboard submission, before submit-time validation and before any mutation request. Even clicking Send with an empty reply shows `演示模式下无法执行此操作` or `This action is unavailable in demo mode.` Keep the draft or form values and the current dialog open. Show the existing business restrictions when they independently make an action unavailable.
- For controls that commit on selection or activation, such as a direct status change or an AI retry, show the same message at that interaction. Keep the displayed committed value and the existing data. A blocked action triggers no optimistic change, success feedback, or loading state.
- Apply the rule across ticket creation, replies, notes, lifecycle, assignment, manual fields, AI resubmission, knowledge article and category actions, AI provider configuration, and Agent Management. Actions that only prepare a later change can use their usual intermediate steps, including compound reply and status workflows.

### Demonstration data

- Public Demo Mode connects to a database containing only fictional business data. When switching from a deployment with real data, point it at the Demo database before making it public. Use ordinary API reads and the existing Seed.
- Extend Seed with a fictional Disabled Agent outside the public sign-in cards and a fictional AI Analysis Provider Configuration. The Agent sample illustrates re-enablement. The provider sample gives the settings page a representative row without selecting an unusable default in a writable installation. Keep Seed idempotent and use synthetic provider material. Sample setup makes no live provider calls.

## Testing Decisions

- Use real isolated PostgreSQL through the existing HTTP integration seam. Verify the Demo Admin directory and filters, role denial for Agent and Customer, and rejection of a representative direct write in each affected area. Verify a blocked operation leaves the corresponding business records, sessions, and queues unchanged. Keep the existing isolated Agent Management review and rate-limit restoration requirements.
- Use the actual deployment mode in representative Playwright journeys. Cover an empty and populated reply, a form with a final confirmation, an immediate-change control, Admin access to the Agent directory, and navigation to creation pages. Assert the bilingual message, retention of local input, and absence of a business mutation request. Cover Customer, Agent, and Admin visibility, a Closed Ticket, narrow navigation, and normal full-business submission.
- Exercise Seed on an isolated database to verify the new sample states are readable and repeated seeding remains idempotent. Sign in with the same seeded account in both modes and verify that an otherwise valid action is blocked in Demo Mode and persists in full-business mode. Use the checked-in HTML for established layouts and full-business interaction reference, and verify the new mode behavior in the application test environment.
- Run the initialization CLI against a migrated, unseeded test database. Verify successful sign-in and Admin access with the supplied credentials. Exercise invalid credentials, confirmation mismatch, a duplicate email, an existing Admin including the Seed and Disabled cases, repeated initialization, and Demo Mode rejection. Assert the resulting account and credential records, absence of password output, and usability from the deployed API runner with a terminal.

## Prototype References

| Surface | Reference |
| --- | --- |
| Login, navigation, and Ticket workflows | [MVP prototype map](../support-desk-mvp/spec.md#prototype-and-ticket-map) |
| Agent directory, forms, and confirmation | [Agent Management prototype map](../agent-management/spec.md#current-prototype-map) |
| Knowledge articles and categories | [Knowledge Base prototype map](../knowledge-base-rag/spec.md#current-prototype-map) |
| Provider settings and activation | [AI Analysis](../../prototypes/ai-analysis-settings.html), [Vector Processing](../../prototypes/vector-processing-settings.html) |
