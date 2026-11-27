import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  e2eAuthSecret,
  e2eProviderEncryptionKey,
  getTestDatabaseUrl,
} from "./auth-fixture";

const e2eRoot = fileURLToPath(new URL(".", import.meta.url));
const repoRoot = resolve(e2eRoot, "../../..");
const e2eWorkerPidFile = resolve(e2eRoot, "generated/e2e-worker.pid");

function startE2eWorker() {
  const worker = spawn(
    "corepack",
    ["pnpm", "--filter", "@repo/api", "exec", "tsx", "scripts/e2e-worker.ts"],
    {
      cwd: repoRoot,
      env: {
        ...process.env,
        AI_PROVIDER_ENCRYPTION_KEY: e2eProviderEncryptionKey,
        DATABASE_URL: testDatabaseUrl,
        REDIS_URL: "redis://127.0.0.1:56379/0",
      },
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    },
  );
  worker.unref();
  mkdirSync(resolve(e2eRoot, "generated"), { recursive: true });
  writeFileSync(e2eWorkerPidFile, String(worker.pid));
  console.log(`[e2e global-setup] e2e-worker pid=${worker.pid}`);
}

const testDatabaseUrl = getTestDatabaseUrl();
const isolatedDatabaseEnv = {
  ...process.env,
  TEST_DATABASE_URL: testDatabaseUrl,
};

export default async function globalSetup() {
  console.log(
    "[e2e global-setup] fixture up → purge → seed:demo → reset demo knowledge → write demo-fixtures.json",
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
      AI_PROVIDER_ENCRYPTION_KEY: e2eProviderEncryptionKey,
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
      "scripts/e2e-reset-demo-knowledge.ts",
    ],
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
      "scripts/e2e-reset-demo-ticket-analysis.ts",
    ],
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
      "scripts/e2e-reset-demo-providers.ts",
    ],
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
      "scripts/write-e2e-demo-fixtures.ts",
    ],
    { env: process.env, stdio: "inherit" },
  );

  execFileSync(
    "corepack",
    [
      "pnpm",
      "--filter",
      "@repo/api",
      "exec",
      "tsx",
      "scripts/e2e-flush-test-redis.ts",
    ],
    {
      env: {
        ...isolatedDatabaseEnv,
        REDIS_URL: "redis://127.0.0.1:56379/0",
      },
      stdio: "inherit",
    },
  );

  if (process.env.E2E_BUSINESS_READ_ONLY === "true") {
    console.log(
      "[e2e global-setup] read-only mode: skipping deterministic analysis and indexing Workers",
    );
  } else {
    startE2eWorker();
  }
}
