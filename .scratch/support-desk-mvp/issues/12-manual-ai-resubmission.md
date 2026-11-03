# 12: Authorized manual resubmission of failed analysis

**What to build:** The current Assignee or Admin can retry a finally failed analysis for a non-Closed ticket, see the new submission progress, and receive one authoritative latest result. Duplicate clicks, old callbacks, or changed assignments cannot authorize extra effective submissions or corrupt results.

**Priority:** P0

**Blocked by:** [10: Asynchronous AI analysis after ticket creation](10-asynchronous-ai-analysis.md).

**Status:** ready-for-agent

**Source:** [Final Spec](../spec.md), failed-only manual resubmission, assignment access, and the confirmed minimal BullMQ reliability boundary. Ticket 10 inherits Ticket 08 through Ticket 09.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** [Failed analysis and retry control](../../../prototypes/desk-ticket-detail.html?ai=failed), [pending analysis](../../../prototypes/desk-ticket-detail.html?ai=pending), [Closed detail](../../../prototypes/desk-ticket-detail.html?state=closed), and [read-only detail](../../../prototypes/desk-ticket-detail.html?mode=readonly). The prototype simulates progress; use actual authorized queue behavior in production.

- [ ] Before implementing UI changes, inspect the linked prototype pages and shared resources. Compare the rendered result in a browser with those pages and DESIGN.md in both languages and relevant desktop/narrow layouts, including the applicable mapped states. Record and resolve differences against the scoped source authorities; tests passing alone do not demonstrate visual/interaction alignment.
- [ ] Add the shared request/response schema and explicit Hono operation for resubmission, with maintained OpenAPI success/error definitions, existing validation/errors/request IDs, and runtime response validation. Expose an appropriate retry control in the existing AI panel.
- [ ] Permit only final failed analysis, a non-Closed ticket, an Active authorized current Assignee/Admin, and a writable deployment. Reject pending, processing, completed, inaccessible, Disabled, and Closed cases using established error semantics. Recheck assignment and state at actual execution.
- [ ] CASL declares permission; a conditional PostgreSQL business update ensures only one new effective submission wins concurrent requests. Use a fresh minimal submission identifier and retain troubleshooting records, not a separate task lifecycle/lease system.
- [ ] Submit the new job after business persistence through the same restricted queue path. Each new submission gets native attempts 2 with fixed 3000ms backoff, Worker concurrency remains 2, and SDK retries remain disabled. A detected enqueue failure preserves the ticket and follows the established failed-state handling.
- [ ] Reuse Ticket 10's minimal result idempotency to ignore superseded or duplicate results/failure callbacks. Preserve independent manual-field confirmation, Closed-field protection, original-content language rules, and one result set per submission rather than per UI locale.
- [ ] No Outbox, scanner, submission expiry, distributed lock, application scheduler, or recovery UI for exceptional orphaned pending/processing records. Preserve the accepted crash/Redis-loss limitations and native stalled recovery; retries do not promise exactly-once provider calls.
- [ ] TanStack Query refreshes the saved analysis panel and polls unfinished work without resetting Public Reply/Internal Note drafts or form state. next-intl translates controls, phase/error feedback, and confirmations only; generated content and the current language preference remain unchanged. AI phase changes never advance ticket activity time.
- [ ] Public Demo reuses the uniform write restriction and cannot enqueue or execute AI, including via direct API requests, duplicate resubmission attempts, or previously queued jobs. Scoped reads of seeded results continue normally.
- [ ] Real PostgreSQL/Redis/Worker Vitest tests with deterministic AI mocks cover concurrent resubmission, two ordinary attempts per new job, old callback rejection, enqueue/final failure, current-Assignee changes, manual confirmation/closure races, visibility, and read-only submission/execution rejection. Focused Playwright tests cover failed-only retry and preserved bilingual drafts.
- [ ] Run repository checks, required migration generation, dependency validation, and affected Worker/image startup checks; fix introduced failures and report the existing lint baseline separately.
