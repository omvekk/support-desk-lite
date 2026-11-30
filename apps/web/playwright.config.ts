import { defineConfig } from "@playwright/test";
import { e2eAuthSecret, e2eProviderEncryptionKey } from "./e2e/auth-fixture";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) {
  throw new Error(
    "TEST_DATABASE_URL is required. Start the isolated services with `corepack pnpm test:services:up`.",
  );
}

const webOrigin = "http://127.0.0.1:3410";
const apiOrigin = "http://127.0.0.1:4410";
const businessReadOnly = process.env.E2E_BUSINESS_READ_ONLY ?? "false";

if (businessReadOnly !== "true" && businessReadOnly !== "false") {
  throw new Error('E2E_BUSINESS_READ_ONLY must be "true" or "false".');
}

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  // Browser journeys share the isolated database and seeded demo fixtures.
  // Keep them sequential so one flow cannot mutate another flow's setup.
  workers: 1,
  reporter: "list",
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: {
    baseURL: webOrigin,
    browserName: "chromium",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command:
        "corepack pnpm --filter @repo/api exec tsx scripts/e2e-server.ts",
      url: `${apiOrigin}/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        AI_PROVIDER_ENCRYPTION_KEY: e2eProviderEncryptionKey,
        BETTER_AUTH_SECRET: e2eAuthSecret,
        BETTER_AUTH_URL: apiOrigin,
        BUSINESS_READ_ONLY: businessReadOnly,
        DATABASE_URL: testDatabaseUrl,
        HOST: "127.0.0.1",
        NODE_ENV: "production",
        PORT: "4410",
        REDIS_URL: "redis://127.0.0.1:56379/0",
        WEB_ORIGIN: webOrigin,
      },
    },
    {
      command: "corepack pnpm --filter @repo/web start",
      url: `${webOrigin}/`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        API_INTERNAL_URL: apiOrigin,
        BUSINESS_READ_ONLY: businessReadOnly,
        E2E_ENABLE_FIXTURES: "true",
        HOSTNAME: "127.0.0.1",
        NEXT_PUBLIC_API_URL: apiOrigin,
        PORT: "3410",
        TZ: "UTC",
      },
    },
  ],
});
