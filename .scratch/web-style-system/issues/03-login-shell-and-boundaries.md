# 03: Migrate login, shared workspace shells, and root boundary pages

**What to build:** Tailwind/shadcn implementations of current login and shared chrome, preserving the appearance and behavior consumed by every production page.

**Priority:** P0

**Blocked by:** [02: Shared primitives](02-shared-ui-primitives.md); read [01](01-audit-and-baseline.md) evidence and completion record too.

**Status:** resolved

**Source:** [Full Spec](../spec.md); existing [login navigation](../../support-desk-mvp/issues/18-login-navigation.md) and [request feedback](../../support-desk-mvp/issues/19-request-action-feedback.md); knowledge [navigation follow-up](../../knowledge-base-rag/issues/14-align-knowledge-breadcrumbs-and-category-rows.md).

**Required reading:** Full effort Spec and its engineering/product/design sources, predecessor records, relevant login/auth/shell delivery tickets, and installed Next.js documentation before framework changes. Inspect login.html and Portal/Desk HTML/shared assets through the source prototype maps. The immutable current-page baseline governs visual parity.

## Acceptance criteria

- [x] Migrate login.css, authenticated-workspace.css, and language-switch.css consumers to Tailwind and appropriate shared shadcn primitives; remove all three files/imports once unused. Keep current dimensions, fonts, branding, colors, navigation grouping, breadcrumbs, and responsive breakpoints.
- [x] Preserve Customer/Desk layouts, Agent/Admin navigation visibility, knowledge submenu/active states, mobile drawer dismissal and focus behavior, long breadcrumb handling, locale selected/focus/aria-pressed states, and logout pending/error/disabled feedback.
- [x] Preserve existing-session checks, demo-card fill-only behavior, submit-through-navigation locks, identity verification, role landing, authorized direct routes, account cache isolation, cookie language behavior, and current loading/error text. Do not change auth or query logic to simplify styling.
- [x] Audit root error/loading/404 pages; replace ordinary controls with suitable existing shadcn composition and use Tailwind where needed while preserving current output. Record existing localization/design gaps separately. No invented boundary-page redesign or new route behavior.
- [x] Verify no starter.css consumer exists, then delete it. Do not style or migrate E2E-only fixtures.
- [x] Compare before/after in both languages, desktop/narrow, current drawer/login breakpoint boundaries, and full/read-only modes. Include knowledge page smoke checks because they inherit this shell, plus framework-boundary evidence and keyboard focus/drawer checks.
- [x] Run all four root checks and focused login/locale/request-feedback/knowledge-navigation browser journeys appropriate to changes. Update audit ownership/status, retain after evidence, and append truthful results and gaps under Comments.

## Comments

- Published on 2026-11-17. Current-page parity explicitly overrides any older prototype appearance for this migration.

## Completion comments

- **Implementation (branch `style/03-shell`, worktree `style-03-shell`, base `b55e4ed`):** Login, Portal/Desk shell, language switch, both breadcrumbs and the one external `.workspace-primary-link` consumer now use Tailwind utilities with the existing `Button`/`Input` primitives. Auth, query, form, permission and locale logic is byte-for-byte unchanged. Four stylesheets were removed: `login.css` (635), `authenticated-workspace.css` (508), `language-switch.css` (44), `app/starter.css` (65) — **1,252 CSS lines deleted**, imports gone, `starter.css` re-confirmed unused. `globals.css` gained only the concrete token mappings needed for the dark brand panel, sidebar/topbar chrome, login control and demo-role colors (documented value-by-value in `audit.md` §12.2); the now-unused `--error` alias was removed.
- **Fidelity:** every overlapping before/after screenshot is **pixel-identical** — 53 pairs report `differingPixels: 0`, `differingRatio: 0`, `bbox: null` via `.scratch/web-style-system/scripts/png-diff.mjs` (tolerance 0). Covered: login zh/en × 1440/390, `/` and `/app` redirects, customer portal, Desk Agent/Admin zh/en × 1440/390, drawer zh/en, knowledge list/read/long breadcrumb, all 1080/1024/820/620 probes, root loading/error/not-found. No broad thresholds were used; the four real drifts found during review were fixed instead (documented below).
- **Breakpoints:** explicit inclusive `[@media(max-width:…)]` arbitrary variants reproduce the old inclusive queries at 1024/820/620/1080. The Desk grid keeps its pre-existing exclusive `max-[1024px]:grid-cols-1`, so the documented 1024px layout defect is preserved (1025/1024/1023 screenshots identical). The v3-prefix audit finding was corrected: Tailwind v4 *does* emit legacy `!ml-0 !h-[30px] !pl-2.5 !text-[13px]`, so the real baseline knowledge subnav is 30px high / no left margin / 10px left padding / 13px text; the migration pins those effective values (`audit.md` §4.3, §12.3).
- **Non-obvious preserved baseline details:** the drawer scrim is only 32px tall in the frozen baseline because the `Button` `h-8` beats `inset:0`; it is kept exactly as rendered. The global reduced-motion `* !important` reset from `login.css` was replaced with per-element `motion-reduce:` variants. Root boundary pages are untouched by design: replacing the native `error.tsx` button with `Button` would visibly change the frozen page, and English-only boundary copy is an existing gap recorded in `audit.md` §9/§12.7. **`app/error.tsx` therefore keeps its native `<button>` as the documented boundary-page exception: the pre-migration visual baseline takes precedence over primitive substitution here, and the exception is recorded in `audit.md` §16.3 and §17.**
- **Shared-consumer exceptions:** to make deleting `authenticated-workspace.css` safe, `ticket-list-workspace.tsx` also received the shell's `.portal-head` layout utilities (plus the allowed `.workspace-primary-link` migration), and `ticket-create-workspace.tsx` received the `.portal-sub` typography utilities. No list/overview/detail CSS or business logic changed; customer portal before/after is 0-diff. Cross-noted in the Ticket 04 record.
- **Evidence:** `.scratch/web-style-system/evidence/ticket-03/after/` — **59 PNGs, 3.96 MiB** (`manifest.md`/`manifest.json` with SHA-256). 53 before/after pairs at 0 diff; 6 new states without a before counterpart: `desk-logout-pending` zh 1440, `login-breakpoint` 621/620/619, `portal-tickets-breakpoint` 819, `desk-tickets-breakpoint` 619. `capture.spec.ts` now takes `EVIDENCE_OUT`/`EVIDENCE_LABEL`/`CAPTURE_SCOPE`; the Ticket 01 default path and behaviour are unchanged.
- **Checks** (repo root, Node v26.13.1 / pnpm 12.15.0, isolated services up):
  - `corepack pnpm lint` — 0 errors / **15** warnings (4 fewer than baseline because the deleted `login.css` `!important` warnings are gone; remaining are pre-existing).
  - `corepack pnpm typecheck` — 7/7 tasks after the probe routes were removed and the build regenerated Next types.
  - `corepack pnpm test` — 6/6 tasks; Web 15 files / 55 tests, API 142 passed + 19 integration files skipped by design, Contracts 33.
  - `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` — 4/4 tasks, 20.3s; route table has no capture probes.
  - `flock … corepack pnpm --filter @repo/web test:e2e e2e/login.spec.ts e2e/locale-acceptance.spec.ts e2e/request-action-feedback.spec.ts e2e/knowledge-navigation.spec.ts` — **22/22 passed (3.8 min)**.
  - `CAPTURE_EVIDENCE=1 CAPTURE_SCOPE=ticket-03 … capture.spec.ts` — **1/1 passed (1.1 min)**; temporary error/loading probe routes were created for the boundary captures and deleted before the final build.
- **Drifts found and fixed during before/after review (not hidden by thresholds):** (1) v3 `!` prefix utilities were actually active; (2) `--color-sidebar-muted` mapping was missing, so sidebar muted text inherited the wrong color; (3) `leading-none` on the language switch lost to the unlayered `button { font: inherit }` reset (needed `leading-none!`); (4) `bg-clip-padding`/oklab alpha and a full-height scrim produced 1px corner and top-strip differences. All are now 0-diff; details in `audit.md` §12.8/§12.10.
- **Gaps:** root boundary pages remain English-only and unstyled by design; the 1024px layout defect remains (required); hover/focus frames are not separately screenshotted (covered by the focused journeys and source parity); the evidence manifest records `revision: b55e4ed` because capture ran from the ticket working tree before the commit — the committed code reproduces it exactly (all comparisons 0 diff).
