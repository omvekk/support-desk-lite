# 03: Open Agent Management in Demo Mode

**What to build:** A Demo Admin can open Agent Management, find fictional Agents by name, email, or status, and explore the account operation flows through their final submission.

**Blocked by:** [01: Show ticket creation and reply workflows in Demo Mode](01-show-ticket-creation-and-replies.md)

**Status:** ready-for-agent

**Source:** [Demo Mode access and demonstration data](../spec.md), [Agent Management prototype map](../../agent-management/spec.md#current-prototype-map), and [Agent Management review setup](../../agent-management/spec.md#review-and-merge-readiness).

- [ ] Active Admins in either mode can access the page through the shared navigation or directly. The normal directory API supplies only the existing Agent projection of name, login email, status, and ID. Keyword and status filters work together. Agent and Customer access remains forbidden in the UI and API.
- [ ] Demo Admins can open the applicable creation, edit, password reset, and disable confirmation flows. Final submissions and immediate re-enablement show localized Demo Mode feedback without changing account, session, or Ticket state. The appropriate direct API write attempts are denied in Demo Mode. Full-business actions retain their existing outcomes.
- [ ] Ordinary Seed includes a fictional Disabled Agent outside the public sign-in cards. Repeated Seed runs preserve the existing account rules and keep the sample available in the Disabled filter.
- [ ] Verify the mode and role boundaries with isolated PostgreSQL. Verify the Demo Admin navigation, directory, filters, and representative action feedback in the application and compare the mapped prototype states in both languages at desktop and narrow widths. Follow the isolated review and rate-limiter restoration requirements for Agent Management.
