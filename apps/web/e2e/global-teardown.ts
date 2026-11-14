import { execFileSync } from "node:child_process";

export default async function globalTeardown() {
  execFileSync(
    "corepack",
    ["pnpm", "--filter", "@repo/api", "test:fixture", "down"],
    { env: process.env, stdio: "inherit" },
  );
}
