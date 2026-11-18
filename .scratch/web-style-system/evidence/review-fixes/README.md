# Review-fixes evidence (2026-11-18)

Recapture of the surfaces touched by the final-review fixes, compared against the
frozen pre-migration baseline in `../before/`. `before/` was not modified.

| Item | Value |
| --- | --- |
| Source revision | `60aa694` (`fix(web-style): keep the UA dialog scroll box`; parent `69f9166` `fix(web-style): apply final review findings`) |
| Baseline compared | `evidence/before/` — Ticket 01 capture at `d554e88` (152 PNG) |
| Build | `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` (production standalone) |
| Capture | `CAPTURE_EVIDENCE=1 EVIDENCE_OUT=… flock /tmp/opencode/web-style-system/e2e.lock -c 'corepack pnpm exec playwright test e2e/evidence/capture.spec.ts'`; 1 passed / 1 skipped, 3.1 min, 144 PNG |
| Environment | Node v26.13.1, pnpm 12.15.0, Playwright 1.64.1 Chromium headless, `TZ=UTC`, `reducedMotion=reduce`, `animations=disabled`, `caret=hide`, test PostgreSQL `127.0.0.1:55432`, Redis `127.0.0.1:56379` |
| Data | `playwright` `globalSetup` purge/seed; demo fixture timestamps and ticket numbers match the frozen seed (SD-0160…SD-0166) |

## Why 144 and not 152

The capture run did **not** enable `CAPTURE_ERROR_ROUTE`/`CAPTURE_LOADING_ROUTE`,
so the eight `error__*` / `loading__*` boundary images were not re-taken (they
require the temporary probe routes documented in `baseline.md` §10). Those
surfaces are untouched by the review fixes (`app/error.tsx` and
`app/loading.tsx` have no diff), and their `final/main` evidence stands. All
other 144 before files were recaptured.

## Result (tolerance 0)

- **137 of 144** recaptured files are pixel-identical to `before/`.
- **7 files** carry AA-only residuals, all listed with full-channel histograms in
  `residual-deltas.txt`:
  - the **6 documented** residuals from Ticket 07 (unchanged values):
    `desk-ticket-detail-ai-replace-dialog` 24 px / max Δ1,
    `desk-ticket-detail-note-draft` 79 px / max Δ7,
    `desk-ticket-detail-reply-draft` 91 px / max Δ7 (each zh-CN and en).
  - **1 new, deterministic 2-pixel residual**:
    `desk-tickets-empty__zh-CN__1440x1000__admin.png` — two pixels at
    `(1134,153)` (Δ1 and Δ5) on the search field's clear-icon glyph. Repeated
    runs are byte-identical to each other and always 2 px from `before/`. It is
    the same focused-search state whose 11 % accent ring moved from a single
    shadow layer to the ring layer stack; no geometry, colour or text change is
    visible and the glyph pixels are otherwise identical.
- No threshold was used and `before/` was not rebaselined.

`diff-summary.tsv` has one row per recaptured file (`differingPixels`, `bbox`).

## Files in this directory

The 52 images for the surfaces named by the review fixes:

- `login*` — login page, session-check, 1080/1081 breakpoint (A3/B2)
- `portal-tickets*` — customer list + 820/821 breakpoint (A1)
- `desk-tickets*` — staff list, empty/error/loading/retried, 620/621 breakpoint (A1, A2)
- `knowledge-article-new*`, `knowledge-article-edit*` — editor including
  `-unsaved` and `-preview` states (B1, E)
- `portal-ticket-detail-close-dialog*` (D)
- `desk-ticket-detail-ai-replace-dialog*` (D)
- `desk-ticket-detail-reply-draft*`, `desk-ticket-detail-note-draft*` (F, H)
- `desk-drawer-open*` (G)

Some states exist only at 1440x1000 in the frozen baseline (close dialog,
AI-replace dialog, reply/note drafts, unsaved editor and preview). No 390x844
counterpart exists for those, so none was invented; the affected routes still
have their 390x844 list/editor captures above.

Other recaptured files were identical and are represented only in
`diff-summary.tsv`.

`checks/` holds the raw logs for this revision: the capture run, the focused
journeys, the four root checks, and the `knowledge-publish-index.spec.ts`
original-locator failure that justifies keeping the `main article p` narrowing.

## Reproduce

```sh
# from apps/web, with the isolated services up and a 4410 build.
# EVIDENCE_OUT must stay inside .scratch/web-style-system/evidence/ and must not
# resolve into the frozen before/ set (symlinks included); use a fresh directory.
CAPTURE_EVIDENCE=1 EVIDENCE_OUT=review-fixes/recapture \
  TEST_DATABASE_URL=postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test \
  flock /tmp/opencode/web-style-system/e2e.lock -c \
  'corepack pnpm exec playwright test e2e/evidence/capture.spec.ts'

# per file
node .scratch/web-style-system/scripts/png-diff.mjs \
  .scratch/web-style-system/evidence/before/<file>.png \
  .scratch/web-style-system/evidence/review-fixes/<file>.png
```

If the demo rows were mutated by earlier E2E runs, reset them before capturing
(the seed uses `onConflictDoNothing`, so it does not overwrite them):

```sql
DELETE FROM ticket;
DELETE FROM knowledge_article;
DELETE FROM knowledge_category;
SELECT setval('ticket_number_seq', 159, true);
```
