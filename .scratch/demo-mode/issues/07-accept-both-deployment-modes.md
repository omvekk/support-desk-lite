# 07: Accept both deployment modes end to end

**What to build:** Verify the seeded portfolio deployment and the writable business deployment through their normal entrypoints. Confirm operators can choose the correct configuration and data for each deployment.

**Blocked by:** [02: Show Ticket handling controls in Demo Mode](02-show-ticket-handling-controls.md), [03: Open Agent Management in Demo Mode](03-open-agent-management-in-demo-mode.md), [04: Show Knowledge Base management workflows in Demo Mode](04-show-knowledge-management-workflows.md), [05: Show AI Assistant configuration workflows in Demo Mode](05-show-ai-assistant-configuration-workflows.md), and [06: Initialize the first Admin through an interactive CLI](06-initialize-the-first-admin.md)

**Status:** ready-for-agent

**Source:** [Demo Mode testing decisions](../spec.md#testing-decisions), [deployment guidance](../../../docs/deployment.md), and [prototype acceptance](../../../DESIGN.md#当前原型与验收).

- [ ] Run both trusted deployment configurations on isolated services. Use the same seeded credentials in the Demo Mode card flow and the blank full-business sign-in form. Verify session operations and representative Customer, Agent, and Admin navigation and reads under both modes.
- [ ] In a real Demo Mode browser session, verify the single mode indicator, authorized action visibility, bilingual and keyboard-accessible feedback, retained input, and absence of business mutation requests. Verify a comparable valid action persists in full-business mode. Use the mapped prototypes for desktop and narrow layout comparison.
- [ ] Exercise representative direct writes across the shipped business areas and verify durable records, sessions, and queues stay intact after rejection. Confirm analysis and indexing Workers remain off in Demo Mode, including with previously queued jobs, and that provider calls are absent.
- [ ] Verify idempotent fictional Seed data and the documented Demo database boundary. Verify the separate unseeded full-business path from migration through Admin initialization to normal sign-in. Align deployment and architecture guidance with the delivered behavior.
- [ ] Run the repository-required lint, typecheck, test, and build checks, plus targeted integration and browser acceptance. Verify affected images and startup paths where required. Record evidence, skips, and inherited issues, and verify rate limiting is restored after isolated Agent Management acceptance.
