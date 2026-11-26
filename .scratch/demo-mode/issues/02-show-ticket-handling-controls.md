# 02: Show Ticket handling controls in Demo Mode

**What to build:** Eligible users can explore Ticket handling from the detail page. An immediate change is intercepted when selected, and actions with a confirmation or compose step are intercepted at their final submission.

**Blocked by:** [01: Show ticket creation and reply workflows in Demo Mode](01-show-ticket-creation-and-replies.md)

**Status:** ready-for-agent

**Source:** [Demo Mode Spec](../spec.md#interaction-and-feedback), [MVP prototype map](../../support-desk-mvp/spec.md#prototype-and-ticket-map), and [Demo Mode design](../../../DESIGN.md#演示模式交互).

- [ ] Show applicable status changes, category and priority confirmation, and Admin assignment controls on Tickets where those actions are available in full-business mode. Load the authorized Assignee choices through the regular API.
- [ ] Allow the existing compound status-and-reply workflow and the Customer's closure confirmation to open. Intercept the final action with Demo Mode feedback, retaining the draft or dialog and the committed Ticket state.
- [ ] Display seeded AI results through authorized reads. Show resubmission for eligible failed analyses and apply the same feedback on activation. Existing role, resource, and lifecycle conditions continue to govern visibility, including Closed Tickets and analyses that do not qualify for retry.
- [ ] Verify an immediate change, final confirmation, and the Closed state in actual Demo Mode. Assert visible feedback and no Web mutation, optimistic update, or pending state. Representative direct API writes to Ticket fields, assignment, lifecycle, and analysis stay blocked with no durable change or queued work. The same eligible workflows still execute in full-business mode.
