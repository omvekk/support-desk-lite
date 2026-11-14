# 18: Direct login navigation and role-specific landing

**What to build:** A successful login goes directly to the role's default page without a second action or an opportunity to switch identity during navigation. Agent/Admin land on the existing Overview; Customer retains the ticket list. Demo cards only fill credentials.

**Priority:** P0

**Blocked by:** [01: Bilingual login](01-bilingual-login.md), [02: Demo identity and access](02-demo-identity-and-access.md), [15: Role-appropriate Overview](15-overview.md) (all resolved).

**Status:** ready-for-agent

**Source:** [Final Spec: confirmed login flow](../spec.md#confirmed-login-flow-and-default-landing), approved user interview on 2026-11-04. This is a follow-up correction; previous tickets' completion records remain historical evidence.

**Required reading:** [AGENTS.md](../../../AGENTS.md), the complete [Final Spec](../spec.md), predecessor completion records above, [architecture](../../../docs/architecture.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/).

**Design and prototypes:** Read the [prototype map](../spec.md#prototype-and-ticket-map), [login](../../../prototypes/login.html), [read-only login](../../../prototypes/login.html?mode=readonly), and shared [CSS](../../../prototypes/assets/app.css), [interaction script](../../../prototypes/assets/app.js), and [translation script](../../../prototypes/assets/i18n.js). The HTML has no authenticated-session simulation; its staff destination remains a desk-list placeholder because no Overview HTML exists. Neither that destination nor the 700ms fixture delay overrides the confirmed production flow. Use existing desk prototypes only for shared visual vocabulary; do not create a new dashboard design.

## Acceptance criteria

- [ ] Reproduce or instrument the reported A-login/B-click sequence before changing the implementation. Record which session, current-user request, and navigation stages execute; distinguish verified behavior from hypotheses. Do not describe the report as proven backend identity leakage without evidence.
- [ ] Successful Agent/Admin authentication and Active identity verification go to `/desk/overview`; Customer goes to `/portal/tickets`. Use the API-verified identity rather than the selected card or a previous account's cache.
- [ ] Demo cards only populate email/password. They do not perform sign-in or sign-out, even when a session becomes available during submission. Switching accounts starts with workspace logout and then a fresh selection/submission.
- [ ] Keep form inputs, login submission, and demo selection locked from submission through completed navigation. Handle duplicate submissions and queued/rapid card clicks. Do not release the lock merely because `router.replace` returned; do not add an arbitrary timer as a correctness mechanism.
- [ ] Remove the login page's intermediate continue/sign-out panel. Show localized signing-in/redirecting feedback instead, including while session/current-user state changes. Never display signing-out feedback for sign-in; successful login needs no second click.
- [ ] Authentication/current-user verification failures show localized feedback and restore an actionable login state with useful input retained. Existing sessions must not trap the user in a loading loop or the removed panel. Disabled/invalid identities never enter a protected workspace, and errors never infer a role from the demo card.
- [ ] A valid existing session at `/login`, `/`, or `/app` automatically reaches the same role default, including on refresh. While checking/redirecting, do not expose an interactive login/card window. Missing or invalid sessions receive the login flow.
- [ ] Preserve explicit authorized `/desk/tickets`, `/desk/tickets/[id]`, `/portal/tickets`, and `/portal/tickets/[id]` destinations. Role-mismatch guards use the correct default when redirecting. Do not force all staff navigation to Overview or add return-to/deep-link restoration features.
- [ ] Preserve API-owned Better Auth, server authorization, Disabled enforcement, account-cache cancellation/clearing, and locale preference. Public read-only mode still permits authentication and authorized reads without business writes, enqueueing, or AI calls. No new API/DB schema, dependency, state framework, or account management scope is required.
- [ ] Add focused production Playwright regression coverage: all three roles' default landings; existing-session entry routes; direct authorized list/detail navigation; login/identity failures; and A submission followed by B click attempts during delayed authentication, current-user verification, and navigation. Verify the resulting account and scoped data and that B never starts a second authentication. Update existing tests that rely on returning to `/login` to switch accounts: use workspace logout first.
- [ ] In a browser, compare the formal login flow with the mapped prototype and DESIGN.md in Chinese/English and wide/narrow layouts. Check pending/error feedback, keyboard interaction, disabled controls, no two-button flash, and locale retention after logout/login. The static prototype cannot establish production identity or race correctness.
- [ ] Run `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, and `corepack pnpm build`; fix introduced failures and record existing failures separately. Run focused production browser journeys with isolated test services and perform other AGENTS.md checks only if corresponding changes occur.

## Investigation pointers

- `apps/web/src/app/login/login-form.tsx`: `signIn` already attempts automatic navigation after sign-in, session refetch, and `/me`. The session branch renders the two-button panel before navigation completes. Its shared `busy` state also produces signing-out text during sign-in.
- `switchAccount` currently fills credentials when signed out, but performs real sign-out/sign-in when a session exists. `finally` releases `busy` after calling `router.replace`, before destination completion is established. These explain the UI operation window; the exact reported stalled transition still needs runtime verification.
- Default-role helpers currently appear in both the login form and `authenticated-workspace.tsx`; inspect `/`, `/app`, `/login`, role guards, translations, and existing E2E expectations together. Avoid a broad navigation refactor.
- API identity comes from the cookie session and an Active-user database check. Existing cache cancellation tests do not establish browser navigation correctness; retain them and test the reported sequence at the browser boundary.

## Comments

- 2026-11-04: Scope and documentation handoff approved. This ticket is ready for separately assigned implementation; creating it does not mark the production bug fixed. Overview has already been delivered under Ticket 15; this follow-up depends on that delivered feature without rewriting its original P1 priority or historical P0 dependency graph.
