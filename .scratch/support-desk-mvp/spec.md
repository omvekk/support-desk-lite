# Support Desk Lite — MVP Spec

Status: Consolidated for final review. No blocking product questions remain from the clarification interview; implementation has not started.

Baseline: [Initial PRD](../../docs/project.md), v0.3. This Spec records confirmed requirements and overrides conflicting baseline statements. Unchanged baseline requirements remain in scope only at the priorities defined here. Existing [architecture](../../docs/architecture.md), [API contract ADR](../../docs/adr/0001-unified-api-response-contract.md), and repository engineering rules remain authoritative for implementation. Interview proposals not recorded as confirmed requirements are not requirements.

## Confirmed Scope

### Delivery goal

- Two to three days is an initial estimate, not a fixed launch deadline.
- Delivery requires a complete core workflow, correct permissions, reliable handling of key failure scenarios, and sound engineering quality.
- Extending the schedule does not authorize scope expansion or speculative infrastructure.

### P0 — Launch requirements

- Authentication and resource authorization.
- Complete ticket lifecycle.
- Public Reply and Internal Note, with visibility isolation.
- Round Robin assignment and manual assignment by Admin.
- Asynchronous AI analysis, BullMQ automatic retries, final failure handling, and manual reanalysis.
- Ticket lists with basic status filtering.
- A basic OpenAPI specification for core APIs.
- Demo accounts, demo data, a public read-only deployment, and a working full-business deployment configuration for local or controlled use.

### P1 — Does not block launch

- Overview.
- Complex combined filters.
- Search experience improvements.
- Complete API documentation presentation.

### Demo accounts and shared data

- Seed one publicly displayed Customer, one Customer not displayed publicly, one Admin, and two Agents.
- The additional Customer and their tickets support resource isolation tests.
- Do not display that Customer's credentials on the login page or in public demo information.
- Public visitors share demo accounts and data; this is an accepted presentation model.
- The public deployment is read only for business data. Earlier assumptions about public ticket writes and the associated abuse, reset, and cost-control infrastructure are superseded.
- Seed is idempotent and does not clear existing business data. Prepopulate tickets covering different states, categories, priorities, assignments, conversations, and AI results, using fictional content.

## Functional Baseline

- One support organization, no multi-tenancy, public registration, or account management API.
- Keep the existing API-owned Better Auth approach; disable public registration on the server as well as in the UI. Next.js route guards do not authorize business operations.
- Customer pages: login, own ticket list with status filtering, creation, and detail. Support pages: ticket list with status filtering and detail. Overview is P1.
- Customer creation accepts a required subject and original description, without customer-selected category, priority, or assignee.
- Create the ticket, original Public message, and automatic assignment in one PostgreSQL transaction. Submit AI work after commit; AI failure must not roll back the ticket.
- Round Robin uses persistent PostgreSQL state and transactional row locking, fixed Agent order, Active Agents only, and an unassigned outcome when none are eligible. Concurrent creation must preserve assignment consistency.
- Keep the six fixed categories: `account`, `usage`, `technical`, `billing`, `feature`, `other`; priorities are Low, Medium, and High, with `medium` as the confirmed default API value.
- Provide paginated ticket and message retrieval with stable ordering, resource authorization, public replies, internal notes, explicit state operations, and Admin assignment operations.
- AI produces schema-validated category, priority, summary, and suggested reply. Staff may insert the suggestion into the editor and edit it; only explicit manual sending creates a Public Reply.
- Hono remains the sole business HTTP API, using `/api/v1`, shared contracts, request IDs, and the established response envelope. Better Auth endpoints retain their own protocol as documented in the architecture.
- Provide a basic OpenAPI specification for core business APIs; a polished documentation UI is P1.
- Full-business Docker Compose supports Web, API, Worker, PostgreSQL, and Redis. API and Worker may share an image with separate entrypoints. PostgreSQL and Redis are not publicly exposed; secrets remain server-side.
- Preserve baseline non-goals: no attachments, notifications, WebSocket, SLA, presence, workload-based assignment, RAG, autonomous AI replies, or generalized workflow/task infrastructure.

## Public Read-Only Demo and Full-Business Mode

- Maintain one business implementation. A server-side configuration determines whether business writes are allowed; the browser cannot override it.
- Full-business mode must support the real end-to-end workflow from ticket creation through Customer closure, with actual PostgreSQL persistence, Round Robin, BullMQ Worker, and AI integration.
- Public read-only mode permits login, logout, switching between displayed demo accounts, and authorized reads. Role switching uses normal authentication and does not permit arbitrary role modification.
- Public read-only mode rejects ticket creation, replies, internal notes, field or status changes, assignment changes, closure, and AI resubmission at the Hono API. Hide or disable corresponding UI actions and explain the read-only mode.
- Authentication session writes needed for login and logout remain allowed. Read-only mode must not inadvertently block those operations or allow unrelated credential/account mutations.
- Public read-only mode must not execute real AI calls, including through a Worker or previously queued jobs. Public deployment configuration must enforce this without replacing the AI implementation with mocks.
- Display seeded AI results through the normal authorized read APIs; no separate demo business architecture or mock AI workflow.
- Retain necessary login rate limiting and basic API access protection. Thresholds are implementation configuration, not a new product quota system.
- Do not implement public-demo ticket-write quotas, AI spending budgets, visitor sandboxes, automatic data resets, public reset endpoints, or additional recovery infrastructure. The earlier proposed Q15 reset command and Q16 write quotas are not required.

## API Authorization and Error Semantics

- Unauthenticated access to protected APIs: `401`.
- Authenticated access to a ticket outside the caller's resource scope: `404`, without revealing its existence.
- A caller who can access the ticket but lacks permission for the requested action: `403`.
- State or concurrency conflicts: `409`.
- Disabled users cannot access protected business APIs through existing sessions.
- Recheck authorization and business state at actual write execution, including the current assignee.
- Public read-only mode adds a uniform business-write restriction error using the established API error structure. Its stable error code and status are to be specified in API design; it does not replace authentication or resource isolation checks.
- Never permit an API response to disclose internal notes or AI-only information to Customers, in either deployment mode.

## Confirmed Lifecycle and Authorization

### State transitions

| Current state    | Agent / Admin transitions               | Customer actions                                                           |
| ---------------- | --------------------------------------- | -------------------------------------------------------------------------- |
| Open             | In Progress, Waiting Customer, Resolved | Reply without changing state                                               |
| In Progress      | Waiting Customer, Resolved              | Reply without changing state                                               |
| Waiting Customer | In Progress, Resolved                   | Reply transitions to In Progress                                           |
| Resolved         | In Progress                             | Reply transitions to In Progress; confirm resolution transitions to Closed |
| Closed           | None                                    | Read only                                                                  |
- Only the Customer who owns the ticket can confirm closure; Admin cannot bypass this rule.
- No transition back to Open is allowed.
- Agent access and actions are limited to tickets currently assigned to that Agent.
- Ordinary Public Reply and Internal Note do not change state, except for the specified Customer reply transitions.
- Entering Waiting Customer or Resolved requires a new Public Reply. Provide reply-and-wait and reply-and-resolve operations.
- Message creation and its associated state transition must commit or fail together.
- Starting work or reopening to In Progress does not require a message.
- Implement explicit business API rules, without a generic workflow engine.

### Closed tickets

- Closed is terminal and the ticket is read only for business operations.
- Reject new messages and notes, changes to category, priority, assignee or status, and manual AI reanalysis.
- AI runs submitted before closure may finish and save analysis records, but may not modify official ticket fields.

### Assignment and access

- Admin may handle unassigned tickets directly.
- Only Active Agents may be assigned; Admin and Customer cannot be assignees.
- Admin may unassign any ticket that is not Closed.
- Assignment changes preserve ticket state and do not advance the Round Robin pointer.
- Reassignment immediately revokes the previous Agent's access and write authority.
- Writes must recheck the current assignee at execution time so stale pages cannot authorize operations after reassignment.

### Account status

- Active / Disabled is preset account configuration in MVP; no account management UI or API.
- Disabled users cannot log in or access protected business APIs through existing sessions.
- Disabled Agents are excluded from automatic and manual assignment.
- Admin manually reassigns non-Closed tickets owned by Disabled Agents.
- No automatic transfer, presence tracking, or account lifecycle management system.

### Acceptance criteria

- Exercise every allowed transition and reject transitions outside the table for every role.
- Verify that only the owning Customer can close a Resolved ticket.
- Verify atomic message-and-state operations, including Customer replies that reopen tickets.
- Reject every prohibited mutation of a Closed ticket, including late AI field updates.
- Verify unassigned-ticket handling, valid assignees, unassignment, and preservation of state and Round Robin position.
- Reject stale Agent writes after reassignment and deny access to the former assignee.
- Reject login and protected API access for Disabled users and exclude Disabled Agents from assignment.

## Confirmed AI Analysis Behavior

- New tickets have category `other` and priority `medium`; neither field is initially manually confirmed.
- AI suggestions remain separate from official fields. AI may update only fields that have not been manually confirmed.
- Explicit staff submission confirms the submitted field even if its value is unchanged. Category and priority are protected independently; omitted fields are not confirmed by that submission.
- At result persistence, recheck manual confirmation and Closed status atomically with any official field updates.
- Do not offer a feature to return a manually confirmed field to automatic AI management.
- Analyze only the ticket subject and original problem description, excluding subsequent replies, internal notes, and other tickets.
- New messages do not trigger analysis. Only final failure on a non-Closed ticket permits manual resubmission by the current Assignee or Admin.
- Customer API responses exclude analysis records, suggested replies, internal errors, manual confirmation flags, and internal notes.
- The current Assignee and Admin may view the latest analysis and a brief sanitized failure reason.
- Do not expose raw model responses, provider error details, invocation configuration, or secrets through business APIs.
- Retain analysis records for troubleshooting, without an analysis history UI or query API.

### Acceptance criteria

- AI can populate both unconfirmed defaults, but cannot overwrite a field explicitly submitted by staff, even when the submitted value matched its previous value.
- Confirming one field does not protect the other field from AI updates.
- Concurrent manual confirmation or closure prevents prohibited AI field updates.
- Verify that model inputs contain only the subject and original description.
- Reject manual resubmission for successful or unfinished analysis, Closed tickets, and callers without current access.
- Verify Customer response exclusion and staff error sanitization at API level.

## Confirmed AI Queue Reliability Boundary

This section records the confirmed replacement for interview proposals Q12–Q14. Earlier proposals introducing additional task lifecycle or recovery infrastructure are explicitly withdrawn.

### Minimal responsibilities

- Use one AI analysis queue and its Worker. BullMQ owns queue execution, retry scheduling, locks, and stalled-job recovery.
- Use native `attempts: 2`, fixed backoff of 3000 ms, and Worker concurrency of 2, as specified by the baseline PRD. Do not add application retry loops or layered automatic model-client retries.
- Prefer native Worker crash and stalled recovery. Do not implement a competing recovery mechanism.
- PostgreSQL stores business analysis status (`pending`, `processing`, `completed`, `failed`) and results; it does not schedule tasks, maintain leases, or manage a second task execution state machine.
- Keep only minimal idempotency checks: identify the associated analysis submission, ignore superseded tasks, and prevent duplicate completion or failure callbacks from overwriting a successful result. Do not build a generic Run management subsystem.
- Final failure permits a new manual submission by an authorized Agent / Admin for a non-Closed ticket. Reject concurrent duplicate resubmissions using a conditional business update rather than a distributed lock.
- A detected enqueue failure must preserve the ticket and mark analysis failed when the database remains available. Automatic retries must not mark analysis failed before the queue reaches final failure.
- Preserve the confirmed prohibition on AI updates to official fields after closure and the baseline protection of manually confirmed fields.

### Explicitly excluded

- Outbox, task scanners, custom retry scheduling, application-managed distributed locks, complex Run management, and timeout recovery frameworks.
- The previously proposed five-minute submission expiry, manual recovery action for expired pending/processing records, and application recovery deadlines are withdrawn.
- The proposed 30-second model-call timeout is not a confirmed requirement. A normal request timeout may be selected during integration without introducing a task recovery framework.
- No promise of exactly-once external AI calls or an absolute two-call maximum across Worker crashes. The two-attempt setting governs ordinary failure retries; native stalled recovery remains authoritative.

### Known MVP limitations

- PostgreSQL commit and Redis enqueue are not atomic. Process termination between them can leave a ticket without a queued analysis and with a pending business status.
- Redis task loss, or failure to persist final business state during a database outage or process termination, can leave business status inconsistent with queue state.
- No automatic reconciliation or end-user recovery framework is provided for those exceptional gaps; they require operator investigation and manual maintenance when encountered.
- Duplicate external model calls may occur after interruption, even though duplicate or obsolete results must not overwrite business data.

These limits do not justify additional launch infrastructure. Normal success, native retry, final failure and manual resubmission, native stalled recovery, and minimal result idempotency remain in scope for validation.

### References

- [BullMQ native failure retries](https://docs.bullmq.io/guide/retrying-failing-jobs)
- [BullMQ stalled jobs](https://docs.bullmq.io/guide/jobs/stalled)
- [BullMQ job IDs](https://docs.bullmq.io/guide/jobs/job-ids)

## Consolidated Launch Acceptance

The lifecycle, authorization, AI, and queue checks above are launch requirements for full-business mode. In addition:

- Verify real Customer creation, concurrent Round Robin assignment, Agent replies and notes, Admin reassignment, AI analysis, and Customer closure in a local or controlled environment.
- Verify normal AI success, first failure followed by success, final failure after native retries, and authorized manual resubmission. Verify native stalled recovery and rejection of duplicate or superseded result updates.
- Verify Redis enqueue failure preserves the ticket and records analysis failure when PostgreSQL is available. Do not require reconciliation of the explicitly accepted exceptional failure gaps.
- Verify pagination, basic status filtering, and a core OpenAPI specification.
- Verify the public deployment allows login, logout, account switching, and scoped reads, while direct API attempts at every business mutation return the uniform read-only error with no business side effects.
- Verify public deployment cannot invoke the real AI provider or execute AI work; seeded results remain visible only to authorized staff.
- Verify ordinary Seed can be run repeatedly without clearing existing data, duplicating fixtures, or triggering AI calls.
- Verify complete business capability with read-only mode disabled; no feature may be removed merely because the public deployment is read only.
- Validate both deployment configurations and the independent production entrypoints needed by the full-business system.
- Run repository lint, typecheck, test, and build checks, database generation for schema changes, and affected image/startup checks as required by AGENTS.md. The initial PRD's existing Markdown table formatting may remain temporarily unchanged per user instruction.

## Handoff to Design and Task Breakdown

- No further product clarification is currently blocking the MVP Spec.
- API shapes, schema fields, the read-only configuration name and error code, basic limiter settings, model integration configuration, and test organization are design or implementation details within this scope.
- Preserve settled requirements and architecture. Do not reopen accepted failure limitations or add public-demo protection infrastructure beyond the confirmed controls.
- Review this consolidated Spec for shared understanding before starting implementation. Design and individual implementation tickets should reference this Spec and include both deployment modes in their relevant acceptance checks.

## Existing Implementation Facts

- The repository currently provides an authenticated starter, not the ticket product.
- Better Auth email/password and cookie sessions already exist. The starter exposes sign-up, which conflicts with the confirmed no-public-registration requirement and must be removed when implementing the product.
- Ticket models, role-based resource authorization, AI analysis, and the queue worker are not implemented yet.
- Existing architecture and ADR decisions remain in force unless explicitly revisited.
