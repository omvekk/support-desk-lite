import { defineConfig } from "@playwright/test";

/**
 * Dedicated config for `capture-addendum.spec.ts`.
 *
 * The addendum compares two pre-built revisions served on a fixed origin, so it
 * must not start the ordinary E2E web servers or reseed the isolated database.
 * Start the target revision yourself (see `evidence/final-addendum/README.md`).
 */
export default defineConfig({
  testDir: ".",
  testMatch: "capture-addendum.spec.ts",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    browserName: "chromium",
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
});
