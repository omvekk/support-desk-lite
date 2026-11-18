# 02: Prepare shared shadcn primitives and semantic Tailwind treatments

**What to build:** The small set of shared UI capabilities needed by actual migration consumers, preserving the existing product appearance.

**Priority:** P0

**Blocked by:** [01: Audit and baseline](01-audit-and-baseline.md).

**Status:** resolved

**Source:** [Full Spec](../spec.md), Implementation rules and Verification and completion; Ticket 01 audit/baseline and completion record.

**Required reading:** Full effort Spec and all engineering/product/design sources linked there; current `components/ui`, `components.json`, `globals.css`, select CSS consumers, both confirmation-dialog implementations/callers, and both tab interfaces. Read the source prototype maps/shared assets for visual context; use Ticket 01's current-page baseline for parity.

## Acceptance criteria

- [x] Audit existing Button/Input/Textarea/Select/Badge/Card/Table and their CSS overrides. Reuse them; add focused variants only for demonstrated common treatments. Avoid changes to default appearance that unexpectedly alter compliant knowledge pages.
- [x] Add missing Dialog and Tabs primitives using the configured shadcn Base UI approach. Verify actual focus/keyboard/open-close contracts with a meaningful browser check when consumers land; do not introduce a new UI library or copy generic default visuals over current product styles.
- [x] Provide a concrete Tailwind-based shared select treatment for list/detail consumers, preserving trigger/content/hover/focus/disabled states and current dimensions. Keep legacy ticket-select.css until both owners migrate; Ticket 05 deletes it last.
- [x] Review globals.css and token needs from the audit. Preserve theme/base and justified shared spinner/reduced-motion rules. Add only mappings needed for current appearance; record retained CSS reasons in audit.md. No business selectors or @apply layer added.
- [x] Ensure static utility discovery, strict types, existing composition conventions, and no premature shared package/factory. Do not migrate feature consumers assigned to Tickets 03–06 in this slice.
- [x] Compare existing shared-component consumers to before evidence in both languages and wide/narrow layouts if any existing primitive default changes. Preserve reviewer-accessible after evidence and record the affected consumer map.
- [x] Run the four root checks required by the full Spec. Document exact results, dependency changes if any, and audit updates under Comments. Any new dependency or production dependency change triggers applicable lockfile/compatibility/image checks from AGENTS.md.

## Comments

- Published on 2026-11-17. Ticket 01 must finish before altering shared primitives or global rules.

## Completion comments

- **Implementation (branch `style/02-primitives`, from `style/web-style-system-integration` tip `3ba145e`):** Added the two missing primitives, a non-breaking Select variant, and the audited `globals.css` changes. No business consumer was migrated, no dependency was added, and `ticket-select.css` is still imported by the list/detail workspaces (Ticket 05 deletes it last).
- **Files:**
  - `apps/web/src/components/ui/dialog.tsx` (new): Base UI 1.6 Dialog composition `Dialog` (controlled Root with dismissal policy), `DialogTrigger`, `DialogContent` (Portal + Backdrop + Popup), `DialogTitle`, `DialogDescription`, `DialogError` (`role="alert"`), `DialogFooter`, `DialogClose`. Backdrop dismissal is off by default; Escape is on by default and can be suppressed with `dismissOnEscape={false}` while a request is pending (repeat Escape is ignored via `eventDetails.cancel()`); focus enters the popup, is trapped, and returns to the invoking control; Title/Description wire `aria-labelledby`/`aria-describedby` automatically. Styling reproduces `.ticket-confirm-dialog` (440px max width, 22px padding, 12px radius, 17px/600 title, 13px/1.6 description, 48% backdrop, same shadow, inherited 16px button typography **and the current top-left placement**); the probe asserts those computed values.
  - `apps/web/src/components/ui/tabs.tsx` (new): `Tabs`, `TabsList`, `TabsTab` (`variant="pill" | "segmented"`), `TabsPanel` (forwards `keepMounted`). Base UI supplies `aria-controls`/`aria-labelledby`, roving `tabIndex`, arrow/Home/End focus, manual Enter/Space activation. `keepMounted` keeps hidden draft panels in the DOM with `hidden` + `inert`, so only the active panel is exposed to assistive tech.
  - `apps/web/src/components/ui/select.tsx`: additive `SelectTrigger variant="field"` reproducing `ticket-select.css` value for value (38px, 8px/10px padding, 15px/normal text, 7px radius, card surface, `input-hover` hover, accent focus border + 3px 11% ring, wait cursor at 65% opacity, 14px icon) plus a 14px icon for that variant. Default trigger/content output is unchanged.
  - `apps/web/src/app/globals.css`: added `--error: var(--red)` (exactly the old fallback) and `--danger: var(--red)`; added the CJK fallback chain to `--font-sans`; removed the duplicate `* { box-sizing }` (preflight covers it); retained theme/base/`button, input { font: inherit }`/global focus outline/`.request-spinner` + reduced motion. No business selectors or `@apply`.
  - `apps/web/src/app/e2e-fixtures/ui-primitives/{page,ui-primitives-fixture}.tsx` (new): `E2E_ENABLE_FIXTURES` runtime-gated fixture proving the contracts; production renders the not-found page (same soft-404 behavior as the existing `locale-drafts` fixture: body is the 404 page, HTTP status is 200 because the shell has already streamed).
  - `apps/web/e2e/evidence/primitives.spec.ts` (new): `CAPTURE_EVIDENCE=1`-gated Playwright probe, skipped by normal `test:e2e`.
  - `.scratch/web-style-system/audit.md`: §4.2 token resolution + new findings, §5/§8/§9/§10 status updates, new §11 implementation record with globals rule-by-rule reasons, select parity table, consumer map, and evidence.
  - `.scratch/web-style-system/evidence/ticket-02/`: `dialog-default-en-1440.png`, `dialog-error-en-1440.png`, `tabs-pill-keepmounted-en-1440.png`, `tabs-segmented-selected-en-1440.png`, `select-field-open-en-1440.png`.
- **Consumer map (downstream, not executed here):** Ticket 05 — the two native dialogs (`close-ticket-dialog.tsx`, `support-composer-dialog.tsx` + their callers) and the composer tablist (`support-composer-parts.tsx`/`support-message-composer.tsx`) use `Dialog`/`Tabs variant="pill"`; list/detail selects (`ticket-list-controls.tsx`, four `ticket-property-*.tsx`) switch to `<SelectTrigger variant="field">`; `ticket-select.css` + both imports are deleted after both list and detail migrate. Ticket 06 — knowledge Edit/Preview uses `Tabs variant="segmented"`, and the knowledge selects (`knowledge-articles-list-workspace.tsx:53`, `knowledge-article-editor-workspace.tsx:697`) can use `variant="field"` to drop their duplicated 38px/15px class strings.
- **Checks (repo root, Node v26.13.1 / pnpm 12.15.0, isolated services up; no `TEST_DATABASE_URL` exported):**
  - `corepack pnpm lint` — passed; 380 files, **0 errors / 19 pre-existing warnings** (same warning set as Ticket 01).
  - `corepack pnpm typecheck` — passed; 7/7 Turbo tasks, 15.0s.
  - `corepack pnpm test` — passed; 6/6 tasks, Web 15 files / 55 tests, API 142 passed + 19 integration files skipped (as designed without `TEST_DATABASE_URL`), Contracts 33.
  - `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` — passed; 4/4 tasks, route table includes the gated fixture; client chunk self-check: `127.0.0.1:4410` present, `localhost:4000` 0 files. Running `corepack pnpm build` without `NEXT_PUBLIC_API_URL` fails by design in `apps/web/src/config/schema.ts` (`expected string, received undefined`); the documented build command with the configured public API URL is required.
  - `CAPTURE_EVIDENCE=1 corepack pnpm exec playwright test --config /tmp/opencode/web-style-system/primitives.config.ts` (under `flock /tmp/opencode/web-style-system/e2e.lock`, production build with `E2E_ENABLE_FIXTURES=true`) — **4/4 passed (4.1s)**: dialog focus entry/trap/return, Escape close, pending Escape/backdrop suppression, repeated Escape, `role="alert"`, Escape→cancel semantics; tabs aria wiring, roving tabIndex, arrow focus + manual activation, `keepMounted` draft retention, hidden panel out of the accessibility tree, both variant computed styles; select field 38px/15px/normal/7px/padding/hover/focus/disabled/content values.
- **New findings recorded in `audit.md` §4.2/§9 (not fixed here):**
  1. The unlayered `button, input { font: inherit }` reset outranks Tailwind utilities: existing Button renders 16px/400 (not `text-sm font-medium`) and the knowledge tabs render 16px/400 although they declare 13.5px/500. Kept to preserve the frozen baseline; new primitives use `!` only where the old UI was explicitly 12px/15px, and pin 16px/400 for the knowledge variant.
  2. The native confirmation dialog opens in the **top-left corner** because preflight removes the UA `dialog { margin: auto }`. The primitive preserves that placement; centering is a separate product decision (one utility pair if approved).
  3. `:root --radius-lg: 14px` overrides Tailwind's theme value at runtime, so `rounded-lg` renders 14px today; new primitives never rely on it for 7/12px values.
  4. `--danger` now resolves to `--red` (`#a62a1f`) instead of the silent `#a12e2e` fallback: only `.ticket-field-error` (12px text) shifts by ΔRGB (5,4,15); Ticket 05 replaces it with `text-danger`.
- **Gaps:** the repository's seeded E2E journey suite was not run (no consumer of the new primitives exists yet; the focused fixture probe is the required browser check). Knowledge select alignment and the two dialog/tablist migrations remain with Tickets 05/06. No Radio primitive was added because no current control needs one beyond the existing visibility cards (Ticket 06 may request it).
