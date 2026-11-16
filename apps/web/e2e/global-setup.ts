import { execFileSync } from "node:child_process";
import { e2eAuthSecret, getTestDatabaseUrl } from "./auth-fixture";

const testDatabaseUrl = getTestDatabaseUrl();
const isolatedDatabaseEnv = {
  ...process.env,
  TEST_DATABASE_URL: testDatabaseUrl,
};

export default async function globalSetup() {
  console.log(
    "[e2e global-setup] fixture up → purge → seed:demo → write demo-fixtures.json",
  );
  execFileSync(
    "corepack",
    ["pnpm", "--filter", "@repo/api", "test:fixture", "up"],
    { env: isolatedDatabaseEnv, stdio: "inherit" },
  );

  execFileSync(
    "corepack",
    [
      "pnpm",
      "--filter",
      "@repo/api",
      "exec",
      "tsx",
      "scripts/e2e-purge-demo-tickets.ts",
    ],
    { env: isolatedDatabaseEnv, stdio: "inherit" },
  );

  execFileSync("corepack", ["pnpm", "--filter", "@repo/api", "seed:demo"], {
    env: {
      ...isolatedDatabaseEnv,
      BETTER_AUTH_SECRET: e2eAuthSecret,
      BETTER_AUTH_URL: "http://127.0.0.1:4410",
      DATABASE_URL: testDatabaseUrl,
      WEB_ORIGIN: "http://127.0.0.1:3410",
    },
    stdio: "inherit",
  });

  execFileSync(
    "corepack",
    [
      "pnpm",
      "--filter",
      "@repo/api",
      "exec",
      "tsx",
      "scripts/write-e2e-demo-fixtures.ts",
    ],
    { env: process.env, stdio: "inherit" },
  );
}
