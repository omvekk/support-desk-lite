import { account, createDbClient, user } from '@repo/db';
import { hashPassword } from 'better-auth/crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createAuth } from './index.js';

function getTestDatabaseUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;

  const url = new URL(value);
  if (
    url.protocol !== 'postgresql:' ||
    url.hostname !== '127.0.0.1' ||
    url.port !== '55432' ||
    url.pathname !== '/support_desk_test' ||
    url.username !== 'support_desk_test'
  ) {
    throw new Error(
      'TEST_DATABASE_URL must point to the isolated support-desk-test Compose database on 127.0.0.1:55432.',
    );
  }

  return value;
}

const testDatabaseUrl = getTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const testOrigin = 'http://localhost:3410';
const testPassword = 'ticket-01-password';
const testEmail = `ticket-01-${crypto.randomUUID()}@example.test`;
const testUserId = crypto.randomUUID();

if (!testDatabaseUrl) {
  describe.skip('API-owned Better Auth integration', () => {});
} else {
  describe('API-owned Better Auth integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const auth = createAuth(database.db, {
      BETTER_AUTH_SECRET: 'ticket-01-test-secret-with-at-least-32-characters',
      BETTER_AUTH_URL: 'http://localhost:4410',
      WEB_ORIGIN: testOrigin,
    });
    const app = createApp(testOrigin, (request) => auth.handler(request));

    beforeAll(async () => {
      const now = new Date();
      await database.db.insert(user).values({
        id: testUserId,
        name: 'Ticket 01 fixture',
        email: testEmail,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      });
      await database.db.insert(account).values({
        id: crypto.randomUUID(),
        accountId: testUserId,
        providerId: 'credential',
        userId: testUserId,
        password: await hashPassword(testPassword),
        createdAt: now,
        updatedAt: now,
      });
    });

    afterAll(async () => {
      await database.pool.query('DELETE FROM "user" WHERE id = $1', [testUserId]);
      await database.pool.end();
    });

    it('rejects public registration through the HTTP endpoint', async () => {
      const response = await app.request('/api/auth/sign-up/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: testOrigin,
        },
        body: JSON.stringify({
          email: `unregistered-${crypto.randomUUID()}@example.test`,
          name: 'Unregistered visitor',
          password: testPassword,
        }),
      });

      expect(response.status).toBe(400);
    });

    it('supports email sign-in, session retrieval, and sign-out through Better Auth', async () => {
      const signIn = await app.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: testOrigin,
        },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      });
      const cookies = signIn.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';', 1)[0])
        .join('; ');

      expect(signIn.ok).toBe(true);
      expect(cookies).toContain('better-auth.session_token=');

      const session = await app.request('/api/auth/get-session', {
        headers: { Cookie: cookies, Origin: testOrigin },
      });
      expect(await session.json()).toMatchObject({ user: { email: testEmail } });

      const signOut = await app.request('/api/auth/sign-out', {
        method: 'POST',
        headers: { Cookie: cookies, Origin: testOrigin },
      });
      expect(signOut.ok).toBe(true);

      const afterSignOut = await app.request('/api/auth/get-session', {
        headers: { Cookie: cookies, Origin: testOrigin },
      });
      expect(await afterSignOut.json()).toBeNull();
    });
  });
}
