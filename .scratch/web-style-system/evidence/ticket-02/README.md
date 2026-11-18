# Ticket 02 primitive evidence

Browser evidence for the shared Dialog/Tabs primitives and the Select `field`
variant. Unlike `../before/`, this folder is **not** a migration baseline: it
proves the contracts the downstream migrations consume and records the visual
values of the new treatments.

## Provenance

| Item | Value |
| --- | --- |
| Source commit | `3ba145e3fe22382602f7d58fee6340e980d88b05` (`style/web-style-system-integration` tip) plus the uncommitted Ticket 02 working tree on branch `style/02-primitives`; the committed ticket sha is the branch tip created from this tree |
| Changed source identity | `apps/web/src/components/ui/dialog.tsx`, `tabs.tsx`, `select.tsx`, `apps/web/src/app/globals.css`, `apps/web/src/app/e2e-fixtures/ui-primitives/*` |
| Build | `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm exec turbo run build --filter=@repo/web --force`; Next.js 16.4.6 production standalone |
| Runtime | `apps/web/scripts/start-server.mjs`, `E2E_ENABLE_FIXTURES=true`, `HOSTNAME=127.0.0.1 PORT=3410 TZ=UTC`; API not needed for these pages |
| Browser | Playwright 1.64.1, bundled Chromium 156.0.8078.4 (headless) |
| Node / pnpm | v26.13.1 / 12.15.0 |
| Viewport / locale | 1440×1000, `en-US`, `timezoneId=UTC`, `reducedMotion=reduce` |
| Route | `/e2e-fixtures/ui-primitives` (runtime-gated; without `E2E_ENABLE_FIXTURES=true` the 404 page is rendered) |
| Data | Fixture-only labels and placeholder drafts; no database or demo tickets |
| Run | `CAPTURE_EVIDENCE=1 flock /tmp/opencode/web-style-system/e2e.lock -c 'corepack pnpm exec playwright test --config /tmp/opencode/web-style-system/primitives.config.ts'` (config has no global setup/web server) |

## Files

| File | State |
| --- | --- |
| `dialog-default-en-1440.png` | Dialog open with Title/Description, focus on the first tabbable control, 440px popup at the current top-left placement |
| `dialog-error-en-1440.png` | Same dialog after a failed confirm: visible `role="alert"` error between description and actions |
| `tabs-pill-keepmounted-en-1440.png` | Composer pill tabs with both `keepMounted` panels; the inactive Public Reply draft is retained |
| `tabs-segmented-selected-en-1440.png` | Knowledge segmented tabs with the inverted selected state |
| `select-field-open-en-1440.png` | `SelectTrigger variant="field"` plus the unchanged popup content |

## Assertions in `apps/web/e2e/evidence/primitives.spec.ts`

- Dialog: 440px/12px radius/22px padding, 17px title, 13px description, inherited 16px action buttons, non-empty shadow; accessible name from `DialogTitle`; optional description wired; focus enters the popup; Escape closes and returns focus to the opener; `dismissOnEscape={false}` ignores repeated Escape; a backdrop press does not close (default policy); focus stays inside the popup (or its focus guards); `DialogError` is a `role="alert"` inside the content.
- Tabs: tab → panel `aria-controls`, panel → tab `aria-labelledby`, roving `tabIndex` (0 / -1), ArrowRight/ArrowLeft move focus without activating, Enter/Space activate, `keepMounted` keeps hidden drafts mounted but out of the accessibility tree (`hidden`; `getByRole("tabpanel")` count 0), both variants' computed background/border/radius/font metrics.
- Select `field`: 38px height, 8px/10px padding, 15px text, `normal` line height, 7px radius, `rgb(255,255,255)` surface, `rgb(19,24,27)` text, `rgb(201,209,203)` border, `rgb(181,191,184)` hover border, 3px focus ring, `wait` cursor + 0.65 opacity when disabled, 14×14 icon, and the unchanged 10px/`shadow-md` popup.
