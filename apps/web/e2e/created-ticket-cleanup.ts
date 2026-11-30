import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { test as base } from "@playwright/test";

export const test = base.extend<{
  createTicketSubject: (description: string) => string;
}>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructured fixture parameter.
  createTicketSubject: async ({}, use) => {
    const subjects: string[] = [];
    await use((description) => {
      const subject = `${description} [e2e:${randomUUID()}]`;
      subjects.push(subject);
      return subject;
    });
    if (subjects.length) {
      execFileSync(
        "corepack",
        [
          "pnpm",
          "--filter",
          "@repo/api",
          "exec",
          "tsx",
          "scripts/e2e-cleanup-created-tickets.ts",
          ...subjects,
        ],
        { stdio: "inherit" },
      );
    }
  },
});
