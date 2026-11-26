# 01: Show ticket creation and reply workflows in Demo Mode

**What to build:** Visitors can open the new Ticket form and use the reply composer on eligible Tickets. The shared navigation identifies Demo Mode, and the final submit action explains the restriction while preserving the visitor's input.

**Blocked by:** None (can start immediately)

**Status:** resolved

**Source:** [Demo Mode Spec](../spec.md#interaction-and-feedback), [MVP prototype map](../../support-desk-mvp/spec.md#prototype-and-ticket-map), and [Demo Mode design](../../../DESIGN.md#演示模式交互).

- [x] Both workspaces display one localized Demo Mode indicator in shared navigation at desktop and narrow widths. Use it in place of redundant Demo notices in the shared shell, Overview, and the Ticket pages covered by this slice.
- [x] A Customer can reach and fill the new Ticket form from the list, including the empty-state entry, or by direct link. On eligible Tickets, Customers and authorized support staff can prepare Public Replies. Support staff can switch to an independent Internal Note draft and insert an available AI Suggestion into a Public Reply using the usual draft replacement interaction.
- [x] A click or keyboard submission shows the design's localized, accessible feedback before submit-time validation, including an empty reply. Preserve entered values and drafts. A blocked submission leaves requests, pending indicators, and success feedback untriggered.
- [x] Verify real Demo Mode browser journeys for empty and populated replies and new Ticket navigation and submission. Compare the mapped prototypes in both languages at desktop and narrow widths. Direct API attempts to create a Ticket, send a Public Reply, or add an Internal Note remain blocked with no business writes or enqueue. Equivalent full-business submissions persist through the usual flow.

## Review record

- 2026-11-26: Added the shared localized Demo Mode navigation indicator and removed duplicate read-only notices from the shared shell, Overview, Ticket list, and Ticket create/composer views. Customer creation and eligible reply forms remain editable; submit handlers stop before form validation and API mutation while preserving local drafts. Support Public Reply/Internal Note drafts remain independent, and available AI suggestions retain the existing replacement confirmation behavior. API write guards were not changed.
- Production Playwright passed 3/3 Demo Mode journeys (Customer ticket creation from an empty list, Customer reply, and Support reply/note/suggestion flow) and 1/1 full-business ticket creation/reply journey. Checks covered empty and populated blocked submits, no POST/pending/success, retained values across locale switching, and 390px narrow layout without horizontal overflow. Mapped Customer create/detail and Support detail prototypes plus shared assets were reviewed in English and Chinese at desktop and narrow widths against DESIGN.md.
- `TEST_DATABASE_URL=... corepack pnpm test` passed: API 53 files/447 tests, contracts 8 files/42 tests, Web 20 files/89 tests; existing API create/reply/Internal Note read-only rejection coverage passed. The first test run followed the full-business E2E and found its persisted demo-customer ticket; the isolated test services were recreated per `docs/environment.md`, then the clean full run passed. No tests were skipped in the final run.
- `corepack pnpm lint`, `corepack pnpm typecheck`, `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build`, changed-file Biome checks, and `git diff --check` passed. Lint reported 15 warnings and no errors. No API, database schema, dependency, or migration changes were needed.
