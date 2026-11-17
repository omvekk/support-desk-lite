# 05: Migrate ticket creation, details, conversation, and AI controls

**What to build:** Tailwind/shadcn versions of current creation and Customer/Support detail workflows, including confirmation dialogs and message tabs without draft or lifecycle regressions.

**Priority:** P0

**Blocked by:** [04: Lists and Overview](04-ticket-lists-and-overview.md). Read Tickets 01–03 evidence and shared-component records too.

**Status:** ready-for-agent

**Source:** [Full Spec](../spec.md), original MVP Tickets 03 and 05–12, and [19: Request feedback](../../support-desk-mvp/issues/19-request-action-feedback.md), plus knowledge-reply product rules where the AI panel includes them.

**Required reading:** Full effort Spec and linked engineering/product/design context, predecessor records, original workflow ticket completion records, current detail/conversation/analysis/creation components and their hooks. Inspect portal-ticket-new.html, portal-ticket-detail.html and desk-ticket-detail.html with mapped state scenarios/shared resources. Use Ticket 01 baseline for visual acceptance.

## Acceptance criteria

- [ ] Migrate ticket-workflows.css across creation, details, fields/properties, timeline, composers, AI panels, notices, loading/error views and all responsive/state selectors. Remove the stylesheet/imports after every consumer migrates.
- [ ] Adopt shared select treatment for detail, then delete ticket-select.css after verifying list and detail imports are gone. No duplicated local select styling system or moved legacy CSS.
- [ ] Replace close-ticket and AI-draft-replacement native dialogs/callers with Ticket 02's shadcn primitive. Preserve intent, labels, visible errors, cancellation policies, pending dismissal locks, single-submit behavior, and focus return. Remove obsolete HTMLDialogElement refs/showModal/close coordination where no longer used.
- [ ] Replace handwritten Public Reply/Internal Note tabs with shadcn Tabs, preserving independent page-session drafts and values across tab/locale/query refresh/polling. Ensure primitive mounting defaults do not clear drafts. Cancellation keeps Public Reply unchanged; confirmation replaces only the intended Public Reply draft, including existing knowledge-suggestion behavior.
- [ ] Preserve creation validation/input retention, title/message contents, role-sensitive timeline and field/action visibility, status transitions, assignment, AI pending/ready/failed/confirmed states, manual retry, request spinners, Closed/read-only restrictions, and current API/query/form boundaries.
- [ ] Compare zh-CN/en, Customer/Agent/Admin authorized variants, wide/narrow/breakpoints, long content, loading/error/empty, writes pending/success/failure, full/read-only and Closed. Include keyboard tabs, both dialogs, Escape/backdrop policies, focus return, repeated activation, and unsent-input retention. Use deterministic AI mocks; no live provider calls are needed.
- [ ] Run four root checks and focused existing creation/messages/lifecycle/fields/assignment/AI-insertion/refresh-drafts/request-feedback browser regressions as applicable. Keep durable before/after and interaction evidence, update audit.md, and append results/gaps under Comments.

## Comments

- Published on 2026-11-17. This slice owns final deletion of shared ticket-select.css after the last consumer migrates.
