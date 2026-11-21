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
      // The worker is spawned detached so it owns a process group. Signal the
      // group so the pnpm wrapper and its tsx/node children all exit; killing
      // only the wrapper leaves workers consuming the shared test Redis queue.
      process.kill(-pid, "SIGTERM");
    } catch {
      try {
        process.kill(pid, "SIGTERM");
      } catch {
        // Worker may already have exited.
      }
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
