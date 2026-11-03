# 08: Admin assignment and immediate access revocation

**What to build:** Admin assigns, reassigns, or unassigns a non-Closed ticket, including tickets held by Disabled Agents. The new Assignee gains access and the former Assignee immediately loses read/write access, even from an already-open page.

**Priority:** P0

**Blocked by:** [04: Role-scoped ticket lists and status filtering](04-scoped-ticket-lists.md), [06: Internal Notes and independent message drafts](06-internal-notes-and-drafts.md).

**Status:** ready-for-agent

**Source:** [Final Spec](../spec.md), assignment/access, account-status, transaction/event, and activity-time requirements.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** [Staff Assignee control](../../../prototypes/desk-ticket-detail.html), [Admin list](../../../prototypes/desk-tickets.html), [Agent list](../../../prototypes/desk-tickets.html?role=agent), and [Closed detail](../../../prototypes/desk-ticket-detail.html?state=closed). Prototype role parameters are review fixtures, not production identity or authorization.

- [ ] Before implementing UI changes, inspect the linked prototype pages and shared resources. Compare the rendered result in a browser with those pages and DESIGN.md in both languages and relevant desktop/narrow layouts, including the applicable mapped states. Record and resolve differences against the scoped source authorities; tests passing alone do not demonstrate visual/interaction alignment.
- [ ] Provide explicit Admin assignment/unassignment operations and only the minimal eligible-Agent lookup needed by the approved detail UI. Reuse shared contracts, typed Hono RPC, runtime response validation, and maintained OpenAPI success/error definitions; do not add a team-management or account-management API.
- [ ] Only Active Agents can be Assignees; Customer, Admin, and Disabled Agents are ineligible. Admin may handle unassigned tickets directly, unassign non-Closed tickets, and manually reassign tickets held by Disabled Agents. There is no Agent self-claim or automatic transfer system.
- [ ] Assignment changes preserve ticket state and do not advance the Round Robin pointer. Persist the assignment change and its internal Ticket Event atomically; preserve ordinary automatic allocation behavior.
- [ ] CASL permits the exact Admin action; Drizzle transactions and conditional updates enforce current assignment and business state. The former Agent immediately loses scoped list/detail/conversation/event access and write authority; stale browser data cannot authorize a later operation.
- [ ] Use 404 outside resource scope, 403 for visible but forbidden actions, and 409 for actual state/concurrency conflicts as applicable. Reject Closed changes and Disabled users. Customer APIs must not disclose internal assignment events or note/AI content.
- [ ] Internal reassignment may advance Support activity, never Customer activity. Store UTC instants and retain correct per-role list ordering; assignment does not imply a visible status change.
- [ ] Match the approved Admin Assignee control and unassigned presentation, using next-intl for interface/feedback and common state translations. Original Agent names remain unchanged. TanStack Query refreshes affected saved views after success without resetting local reply/note drafts or leaking former-account caches.
- [ ] Reuse the uniform server-side business-write restriction for assignment and unassignment. Public read-only Demo permits scoped reads but direct API assignment attempts are rejected with no assignment, event, pointer, queue, or AI side effects.
- [ ] Real PostgreSQL integration tests cover eligibility, unassignment, Disabled-Agent transfer, unchanged state/pointer, internal-event visibility, and controlled reassignment racing with a former Agent's public/internal write. Focused browser tests demonstrate Admin transfer and the former Agent's next request being denied; UI visibility is not the authorization test.
- [ ] Run repository checks, migration generation when needed, and relevant dependency/image validation. Fix introduced failures and report existing lint issues separately; do not add distributed locks or generalized assignment infrastructure.
