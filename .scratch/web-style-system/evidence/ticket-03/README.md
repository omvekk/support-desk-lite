# Ticket 03 after-migration evidence

- Captured from the `style/03-shell` working tree (base commit `b55e4ed`), production standalone build with `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410`.
- 59 PNGs (3.96 MiB). Same file naming, viewport heights, locales, roles and states as `../before/`; `manifest.json` records route/locale/viewport/role/state, bytes and SHA-256.
- Capture command (from the repo root, isolated test services up):

  ```sh
  CAPTURE_EVIDENCE=1 CAPTURE_SCOPE=ticket-03 \
  EVIDENCE_OUT=ticket-03/after EVIDENCE_LABEL="Ticket 03 after-migration evidence" \
  CAPTURE_ERROR_ROUTE=1 CAPTURE_LOADING_ROUTE=1 \
  TEST_DATABASE_URL=postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test \
  TEST_REDIS_URL=redis://127.0.0.1:56379/0 \
  flock /tmp/opencode/web-style-system/e2e.lock -c \
    'corepack pnpm --filter @repo/web test:e2e e2e/evidence/capture.spec.ts'
  ```

  The error/loading captures required the temporary `apps/web/src/app/capture-probe-baseline/{error,slow}` routes documented in `../../baseline.md` §10; they were deleted before the final commit/build.

## Result

All 53 files that also exist in `../before/` compare at **0 differing pixels** with tolerance 0:

```sh
node .scratch/web-style-system/scripts/png-diff.mjs \
  .scratch/web-style-system/evidence/before/<file>.png \
  .scratch/web-style-system/evidence/ticket-03/after/<file>.png
# differingPixels: 0, differingRatio: 0, bbox: null
```

Coverage: login zh/en × 1440/390, `/` and `/app` redirects, customer portal, Desk Agent/Admin zh/en × 1440/390, drawer zh/en, knowledge list/read/long breadcrumb, 1080/1024/820/620 breakpoint probes, root loading/error/not-found.

Six files have no before counterpart (new boundary probes or previously uncaptured states):

- `desk-logout-pending__zh-CN__1440x1000__admin.png`
- `login-breakpoint__zh-CN__621x1000__guest.png`
- `login-breakpoint__zh-CN__620x1000__guest.png`
- `login-breakpoint__zh-CN__619x1000__guest.png`
- `portal-tickets-breakpoint__zh-CN__819x1000__customer.png`
- `desk-tickets-breakpoint__zh-CN__619x1000__admin.png`
