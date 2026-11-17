# 01: Audit production styles and freeze the current-page baseline

**What to build:** A complete actionable audit and durable pre-migration visual/interaction evidence, captured before any shared primitive or styling change.

**Priority:** P0

**Blocked by:** None.

**Status:** resolved

**Source:** User-confirmed Q1–Q6; [full Spec](../spec.md), especially Audit and baseline contract. The Spec's initial source inventory is preliminary, not the completed audit.

**Required reading:** Full effort Spec, [MVP Spec](../../support-desk-mvp/spec.md), [knowledge Spec](../../knowledge-base-rag/spec.md), [AGENTS.md](../../../AGENTS.md), [Web instructions](../../../apps/web/AGENTS.md), [architecture](../../../docs/architecture.md), [environment](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), applicable [ADRs](../../../docs/adr/), and original delivery/completion records for each audited surface. Read the source Specs' prototype maps and their linked HTML/shared assets. Current production pages, not prototypes, are this migration's visual baseline.

## Acceptance criteria

- [x] Produce `../audit.md` covering every production route, shared component/control family, stylesheet/import/consumer, custom or inline styling mechanism, token duplication, and responsive behavior. Assign migrate/retain/remove decisions and ownership across Tickets 02–06. Explicitly list zero-findings where appropriate.
- [x] Confirm the initial CSS inventory and starter.css usage at actual HEAD. Include shadcn overrides, native Dialog/Tabs, Markdown content, loading/error/404, and already-compliant knowledge code. Do not infer compliance from the presence of Tailwind or a shadcn import alone.
- [x] Produce immutable `../baseline.md` and reviewer-accessible before screenshots according to the full Spec: exact source identity, environment/data, role/locale/mode/viewport/state coverage matrix, breakpoint probes, setup/reproduction instructions, and interaction outcomes. Capture the baseline for all slices now, not after shared components change.
- [x] Include Customer/Agent/Admin authorized variants, zh-CN/en, wide/narrow, full/read-only, long content, transient states, dialogs/drawer, and draft retention. Document evidence reused for shared surfaces and the rationale for every N/A cell.
- [x] List existing defects and prototype/current-page differences separately. Record the existing English-only root boundary pages without translating or redesigning them.
- [x] Establish actual current check results with `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, `corepack pnpm build`, using isolated services and the environment contract. Store failure details as baseline evidence, not historical assumptions.
- [x] Preserve artifacts outside disposable test-results, or provide durable artifact retrieval instructions. Block downstream migration until baseline coverage is complete; explicitly report missing environment access or scenarios.
- [x] No production CSS/component/business implementation changes in this ticket. Append completion/evidence paths and any verification gaps under Comments.

## Comments

- Published on 2026-11-17. This ticket begins execution; this planning session did not capture browser baselines.

## Completion comments

- **Implementation (ticket/01-audit-baseline, 2026-11-17):** Added `../audit.md`, `../baseline.md`, `../evidence/before/` (152 PNGs + `manifest.md`/`manifest.json`, 13.14 MiB), and the opt-in `apps/web/e2e/evidence/capture.spec.ts`. No production CSS, component, contract, API, database, or business behavior changed. Two temporary `capture-probe-baseline` routes were used only to render the root error/loading boundaries, then deleted before commit; the final production build contains no probe route.
- **Audit results:** Confirmed 4,275 CSS lines at HEAD (7 business/shell stylesheets 4,065 + `globals.css` 145 + unused `starter.css` 65), 10 CSS import sites, zero JSX inline styles/CSS Modules/`<style>`/CSS-in-JS/`@apply`/`dangerouslySetInnerHTML`, 400 arbitrary-value utilities across 19 files, 2 native `<dialog>`s, 2 handwritten tablists, undefined `--error`/`--danger`, v3 `!` prefixes at `authenticated-workspace.tsx:286,295`, three custom `sr-only` copies, and dead `login-secondary`/`login-session__identity`/`login-demo-accounts__empty` rules. Every route, stylesheet, control family, breakpoint, and zero-finding mechanism has a decision and Ticket 02–06 owner in `audit.md`.
- **Baseline identity:** HEAD `d554e8802254655506fa82b4b6c7a02ee4402a57`, production standalone build with `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410`, Node v26.13.1, Playwright 1.64.1 / Chrome for Testing 158.0.8127.18, `TZ=UTC`. Login was performed once per role; session cookies were kept outside the repository in `/tmp/opencode/web-style-system/state/`. Better Auth `/get-session` responses were cached/replayed in the capture run to avoid the 100-request window; `/api/v1/me` and all business APIs stayed live.
- **Commands and results (this worktree):**
  - `corepack pnpm lint` — passed; Biome checked 375 files, **0 errors / 19 existing warnings**.
  - `corepack pnpm typecheck` — passed; 7/7 Turbo tasks (6 cached), 15.7s.
  - `corepack pnpm test` — passed; with `TEST_DATABASE_URL`/`TEST_REDIS_URL` the full suite reported **259/260** tests passing and one pre-existing failure in `apps/api/src/demo/seed.integration.test.ts` (`expected 'failed' to be 'completed'`; reproducible on a fresh isolated volume when that file runs alone). The standard no-integration run (`corepack pnpm exec turbo run test --force`) passed all 6 tasks in 26.1s: contracts 33, API 142 passed + 19 files skipped, Web 55.
  - `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` — passed; 4/4 tasks, final build 22.3s. Built-client self-check: `127.0.0.1:4410` present, `localhost:4000` 0 files, no `capture-probe` route.
  - `CAPTURE_EVIDENCE=1 … flock /tmp/opencode/web-style-system/e2e.lock -c 'corepack pnpm --filter @repo/web test:e2e e2e/evidence/capture.spec.ts'` — **1 passed (2.8m)**; 152 files, 0 missing, 2 boundary PNGs at 4,142 B (visibly non-blank `Loading…`), all others >5 KiB.
- **Interactions verified in browser:** signed-out `/` and `/app` → `/login`; signed-in `/login` session-check → `/desk/overview`; role landing; mobile drawer; list loading/empty/error/retry; detail initial error/retry; independent Public Reply/Internal Note drafts; close and AI-replace dialogs; overview/knowledge loading/error/retry; publication filter default/reset and Draft selection; read-only form banner/disabled writes; knowledge Edit/Preview with unsaved input; long breadcrumb truncation; root loading/error/not-found.
- **Breakpoint probes:** 1081/1080 login, 1025/1024/1023 workspace, 1241/1240 and 1121/1120 detail, 921/920 editor, 821/820 portal nav, 621/620 list. **Found a pre-existing defect at exactly 1024px:** CSS switches the sidebar to fixed at `max-width:1024px` while Tailwind `max-[1024px]` is exclusive, leaving a `236px 773px` grid with the main content squeezed into 236px; 1023px is correct. Recorded as a defect, not fixed by this ticket.
- **Evidence paths:** `.scratch/web-style-system/audit.md`, `.scratch/web-style-system/baseline.md`, `.scratch/web-style-system/evidence/before/manifest.md`, `.scratch/web-style-system/evidence/before/manifest.json`. Reproduction and boundary-probe instructions are in `baseline.md` §10.
- **Verification gaps (baseline §11):** hover/focus frames not exhaustively screenshotted (G1); AI insufficient/failed panels not screenshotted (G2); logout pending not captured (G3); long-title breadcrumb only at 1440 (G4); most transient states only zh/wide (G5); error/loading evidence needs re-created throwaway probes to regenerate (G6); staff-on-portal and customer-on-desk forbidden redirects were code/API-verified but not screenshotted (G7); real AI/index workers not exercised (G8).
