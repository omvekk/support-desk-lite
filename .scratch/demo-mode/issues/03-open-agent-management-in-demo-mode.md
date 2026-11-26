# 03: Open Agent Management in Demo Mode

**What to build:** A Demo Admin can open Agent Management, find fictional Agents by name, email, or status, and explore the account operation flows through their final submission.

**Blocked by:** [01: Show ticket creation and reply workflows in Demo Mode](01-show-ticket-creation-and-replies.md)

**Status:** resolved

**Source:** [Demo Mode access and demonstration data](../spec.md), [Agent Management prototype map](../../agent-management/spec.md#current-prototype-map), and [Agent Management review setup](../../agent-management/spec.md#review-and-merge-readiness).

- [x] Active Admins in either mode can access the page through the shared navigation or directly. The normal directory API supplies only the existing Agent projection of name, login email, status, and ID. Keyword and status filters work together. Agent and Customer access remains forbidden in the UI and API.
- [x] Demo Admins can open the applicable creation, edit, password reset, and disable confirmation flows. Final submissions and immediate re-enablement show localized Demo Mode feedback without changing account, session, or Ticket state. The appropriate direct API write attempts are denied in Demo Mode. Full-business actions retain their existing outcomes.
- [x] Ordinary Seed includes a fictional Disabled Agent outside the public sign-in cards. Repeated Seed runs preserve the existing account rules and keep the sample available in the Disabled filter.
- [x] Verify the mode and role boundaries with isolated PostgreSQL. Verify the Demo Admin navigation, directory, filters, and representative action feedback in the application and compare the mapped prototype states in both languages at desktop and narrow widths. Follow the isolated review and rate-limiter restoration requirements for Agent Management.

## Review record

- 2026-11-26: Enabled the Agent-only directory read for Active Admins in either deployment mode while retaining Agent/Customer denial and the existing name, login email, status, and ID projection. Kept every account, credential, and status mutation behind the full-business write guard; Demo-mode API attempts return the existing `READ_ONLY_MODE` contract.
- Demo Admins can prepare create, edit, password reset, disable, and re-enable actions. Final actions stop before mutation and show localized Demo Mode feedback while preserving form values and dialogs. Added the fictional Disabled Agent `demo.disabled-agent@supportdesk.example`; repeated Seed restores its Disabled state and the sample stays outside public sign-in cards.
- Focused isolated PostgreSQL coverage passed: 6 files and 36 tests across Agent list/create/edit/disable/enable and Demo seed. Production Playwright passed the Demo Agent Management suite (2/2) and full-business Agent Management suite (11/11), including the updated public read-only Admin directory/filter journey. Checks cover role denial, combined search/status filtering, blocked actions with no write request, and existing full-business outcomes.
- Reviewed `prototypes/agent-management.html` in English and Chinese at desktop and 390px. The desktop table, narrow single-column cards, filters, and language labels align with the mapped layout. Demo-mode access follows the Demo Spec, which supersedes the prototype's full-business-only access note. The application E2E also confirmed the Demo Admin page fits 390px without horizontal overflow.
- `corepack pnpm typecheck`, `corepack pnpm lint`, and `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` passed; lint reported 15 existing Knowledge calibration warnings. The production build was repeated after restoring `apps/api/src/server.ts`. The isolated limiter override was temporary; the server uses `createAuth(database.db, apiEnv)` with no rate-limit override, and no limiter-specific tests were run.
