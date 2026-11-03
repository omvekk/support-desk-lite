import { execFileSync } from "node:child_process";

export default async function globalSetup() {
  execFileSync(
    "corepack",
    ["pnpm", "--filter", "@repo/api", "test:fixture", "up"],
    { env: process.env, stdio: "inherit" },
  );
}
