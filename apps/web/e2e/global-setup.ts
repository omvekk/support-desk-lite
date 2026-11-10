import { execFileSync } from "node:child_process";
import { e2eAuthSecret, getTestDatabaseUrl } from "./auth-fixture";

export default async function globalSetup() {
  execFileSync(
    "corepack",
    ["pnpm", "--filter", "@repo/api", "test:fixture", "up"],
    { env: process.env, stdio: "inherit" },
  );

  execFileSync("corepack", ["pnpm", "--filter", "@repo/api", "seed:demo"], {
    env: {
      ...process.env,
      BETTER_AUTH_SECRET: e2eAuthSecret,
      BETTER_AUTH_URL: "http://127.0.0.1:4410",
      DATABASE_URL: getTestDatabaseUrl(),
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
      "scripts/e2e-purge-demo-tickets.ts",
    ],
    {
      env: {
        ...process.env,
        DATABASE_URL: getTestDatabaseUrl(),
      },
      stdio: "inherit",
    },
  );
}
