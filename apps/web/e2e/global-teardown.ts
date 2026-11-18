import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const e2eWorkerPidFile = resolve(
  fileURLToPath(new URL(".", import.meta.url)),
  "generated/e2e-worker.pid",
);

function stopE2eWorker() {
  if (!existsSync(e2eWorkerPidFile)) return;
  const pid = Number.parseInt(readFileSync(e2eWorkerPidFile, "utf8"), 10);
  if (Number.isFinite(pid)) {
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      // Worker may already have exited.
    }
  }
  unlinkSync(e2eWorkerPidFile);
}

export default async function globalTeardown() {
  stopE2eWorker();
  execFileSync(
    "corepack",
    ["pnpm", "--filter", "@repo/api", "test:fixture", "down"],
    { env: process.env, stdio: "inherit" },
  );
}
