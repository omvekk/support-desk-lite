import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

type DemoFixturesFile = {
  tickets: Array<{ key: string; id: string }>;
};

const fixtureRoot = fileURLToPath(new URL(".", import.meta.url));

function loadDemoFixtures(): DemoFixturesFile {
  const path = resolve(fixtureRoot, "generated/demo-fixtures.json");
  return JSON.parse(readFileSync(path, "utf8")) as DemoFixturesFile;
}

export function demoTicketId(fixtureKey: string): string {
  const entry = loadDemoFixtures().tickets.find(
    (ticket) => ticket.key === fixtureKey,
  );
  if (!entry) {
    throw new Error(
      `Unknown demo fixture key "${fixtureKey}". Run Playwright global setup to generate demo-fixtures.json.`,
    );
  }
  return entry.id;
}

export function allDemoTicketIds(): string[] {
  return loadDemoFixtures().tickets.map((ticket) => ticket.id);
}

export const demoTicketFixtureKeys = loadDemoFixtures().tickets.map(
  (ticket) => ticket.key,
);
