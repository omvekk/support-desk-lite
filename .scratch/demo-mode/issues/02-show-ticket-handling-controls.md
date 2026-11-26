# 02: Show Ticket handling controls in Demo Mode

**What to build:** Eligible users can explore Ticket handling from the detail page. An immediate change is intercepted when selected, and actions with a confirmation or compose step are intercepted at their final submission.

**Blocked by:** [01: Show ticket creation and reply workflows in Demo Mode](01-show-ticket-creation-and-replies.md)

**Status:** resolved

**Source:** [Demo Mode Spec](../spec.md#interaction-and-feedback), [MVP prototype map](../../support-desk-mvp/spec.md#prototype-and-ticket-map), and [Demo Mode design](../../../DESIGN.md#演示模式交互).

- [x] Show applicable status changes, category and priority confirmation, and Admin assignment controls on Tickets where those actions are available in full-business mode. Load the authorized Assignee choices through the regular API.
- [x] Allow the existing compound status-and-reply workflow and the Customer's closure confirmation to open. Intercept the final action with Demo Mode feedback, retaining the draft or dialog and the committed Ticket state.
- [x] Display seeded AI results through authorized reads. Show resubmission for eligible failed analyses and apply the same feedback on activation. Existing role, resource, and lifecycle conditions continue to govern visibility, including Closed Tickets and analyses that do not qualify for retry.
- [x] Verify an immediate change, final confirmation, and the Closed state in actual Demo Mode. Assert visible feedback and no Web mutation, optimistic update, or pending state. Representative direct API writes to Ticket fields, assignment, lifecycle, and analysis stay blocked with no durable change or queued work. The same eligible workflows still execute in full-business mode.

## Review record

- 2026-11-26: Eligible assigned Agent/Admin ticket controls now stay visible in Demo Mode while role, assignment, and non-Closed lifecycle scope remain authoritative. Admin Assignee choices use the regular authorized read. Status, assignment, category/priority confirmation, Customer closure, and eligible failed-analysis retry stop at the Web action boundary with localized feedback and without optimistic or pending state; compose drafts and the Customer confirmation dialog remain available.
- Focused API integration passed: ticket fields, assignment, messages/lifecycle, and analysis resubmission, 4 files/53 tests. Read-only API cases reject writes without changing fields, assignee, messages, status/events, or analysis records; analysis resubmission does not enqueue work. Write-enabled operations in the same focused suites continue to pass.
- `E2E_BUSINESS_READ_ONLY=true` Demo Mode Playwright journey passed 2/2. It covered the ordinary Assignee GET, visible status/category/priority/assignment controls, blocked immediate and confirmation actions with unchanged saved values and no Ticket mutation/pending state, compound reply draft retention, failed-analysis retry in Chinese, Closed-ticket restrictions, and Customer closure feedback/dialog retention in English desktop and Chinese at 390px.
- `corepack pnpm --filter @repo/web exec vitest run` on the permission and action-gate tests passed 11/11. `corepack pnpm typecheck`, the post-merge production build, changed-area Biome checks, and `git diff --check` passed. No database schema or migration changes were needed.
- Compared the mapped Staff and Customer Ticket detail prototypes and shared `theme.css`, `shell.js`, `app.js`, `icons.js`, and `i18n.js` in Chromium. Staff detail was reviewed in English and Chinese at 1440px and 390px; Customer detail was reviewed in both languages at both widths. The Staff prototype shows the existing status, field, Assignee, and AI controls. It does not include the Customer Resolved confirmation state or Demo feedback, so the production Demo journey supplies that state as specified by DESIGN.md. No horizontal overflow appeared in the narrow prototype or Demo page.
