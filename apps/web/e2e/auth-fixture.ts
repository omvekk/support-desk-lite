export const authFixture = {
  email: "ticket-01-playwright@supportdesk.test",
  name: "Ticket 01 browser fixture",
  password: "ticket-01-playwright-password",
  userId: "ticket-01-playwright-user",
} as const;

export const ticketAdminFixture = {
  email: "ticket-03-playwright-admin@supportdesk.test",
  name: "Ticket 03 browser admin",
  password: "ticket-03-playwright-admin-password",
  userId: "ticket-03-playwright-admin",
} as const;

export const e2eAuthSecret =
  "ticket-01-playwright-secret-with-at-least-32-characters";

/** Deterministic 32-byte key for provider encryption in the isolated E2E API and Worker. */
export const e2eProviderEncryptionKey = Buffer.alloc(32, 9).toString("base64");

export function getTestDatabaseUrl(): string {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) {
    throw new Error(
      "TEST_DATABASE_URL is required. Start the isolated services with `corepack pnpm test:services:up`.",
    );
  }

  const url = new URL(value);
  if (
    url.protocol !== "postgresql:" ||
    url.hostname !== "127.0.0.1" ||
    url.port !== "55432" ||
    url.pathname !== "/support_desk_test" ||
    url.username !== "support_desk_test"
  ) {
    throw new Error(
      "TEST_DATABASE_URL must point to the isolated support-desk-test Compose database on 127.0.0.1:55432.",
    );
  }

  return value;
}
