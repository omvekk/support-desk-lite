# 03: Migrate login, shared workspace shells, and root boundary pages

**What to build:** Tailwind/shadcn implementations of current login and shared chrome, preserving the appearance and behavior consumed by every production page.

**Priority:** P0

**Blocked by:** [02: Shared primitives](02-shared-ui-primitives.md); read [01](01-audit-and-baseline.md) evidence and completion record too.

**Status:** ready-for-agent

**Source:** [Full Spec](../spec.md); existing [login navigation](../../support-desk-mvp/issues/18-login-navigation.md) and [request feedback](../../support-desk-mvp/issues/19-request-action-feedback.md); knowledge [navigation follow-up](../../knowledge-base-rag/issues/14-align-knowledge-breadcrumbs-and-category-rows.md).

**Required reading:** Full effort Spec and its engineering/product/design sources, predecessor records, relevant login/auth/shell delivery tickets, and installed Next.js documentation before framework changes. Inspect login.html and Portal/Desk HTML/shared assets through the source prototype maps. The immutable current-page baseline governs visual parity.

## Acceptance criteria

- [ ] Migrate login.css, authenticated-workspace.css, and language-switch.css consumers to Tailwind and appropriate shared shadcn primitives; remove all three files/imports once unused. Keep current dimensions, fonts, branding, colors, navigation grouping, breadcrumbs, and responsive breakpoints.
- [ ] Preserve Customer/Desk layouts, Agent/Admin navigation visibility, knowledge submenu/active states, mobile drawer dismissal and focus behavior, long breadcrumb handling, locale selected/focus/aria-pressed states, and logout pending/error/disabled feedback.
- [ ] Preserve existing-session checks, demo-card fill-only behavior, submit-through-navigation locks, identity verification, role landing, authorized direct routes, account cache isolation, cookie language behavior, and current loading/error text. Do not change auth or query logic to simplify styling.
- [ ] Audit root error/loading/404 pages; replace ordinary controls with suitable existing shadcn composition and use Tailwind where needed while preserving current output. Record existing localization/design gaps separately. No invented boundary-page redesign or new route behavior.
- [ ] Verify no starter.css consumer exists, then delete it. Do not style or migrate E2E-only fixtures.
- [ ] Compare before/after in both languages, desktop/narrow, current drawer/login breakpoint boundaries, and full/read-only modes. Include knowledge page smoke checks because they inherit this shell, plus framework-boundary evidence and keyboard focus/drawer checks.
- [ ] Run all four root checks and focused login/locale/request-feedback/knowledge-navigation browser journeys appropriate to changes. Update audit ownership/status, retain after evidence, and append truthful results and gaps under Comments.

## Comments

- Published on 2026-11-17. Current-page parity explicitly overrides any older prototype appearance for this migration.
