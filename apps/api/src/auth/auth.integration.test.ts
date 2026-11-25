import { apiErrorResponseSchema, currentUserSuccessResponseSchema } from '@repo/contracts';
import { account, createDbClient, user } from '@repo/db';
import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createCurrentUserResolver } from './identity.js';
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
      rateLimit: { enabled: false },
    });
    const app = createApp(
      testOrigin,
      (request) => auth.handler(request),
      createCurrentUserResolver(auth, database.db),
      { database: database.db },
    );

    beforeAll(async () => {
      const now = new Date();
      await database.db.insert(user).values({
        id: testUserId,
        name: 'Ticket 01 fixture',
        email: testEmail,
        role: 'agent',
        banned: false,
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

      expect(response.status).toBe(404);
    });

    it('hides Better Auth account, profile, password, and session-management routes', async () => {
      const blockedRequests: Array<{ method: 'GET' | 'POST'; path: string }> = [
        { method: 'POST', path: '/api/auth/sign-up/email' },
        { method: 'POST', path: '/api/auth/sign-in/social' },
        { method: 'POST', path: '/api/auth/update-user' },
        { method: 'POST', path: '/api/auth/change-email' },
        { method: 'POST', path: '/api/auth/change-password' },
        { method: 'POST', path: '/api/auth/set-password' },
        { method: 'POST', path: '/api/auth/delete-user' },
        { method: 'POST', path: '/api/auth/request-password-reset' },
        { method: 'POST', path: '/api/auth/reset-password' },
        { method: 'GET', path: '/api/auth/reset-password/opaque-token' },
        { method: 'POST', path: '/api/auth/verify-password' },
        { method: 'POST', path: '/api/auth/verify-email' },
        { method: 'POST', path: '/api/auth/send-verification-email' },
        { method: 'POST', path: '/api/auth/update-session' },
        { method: 'GET', path: '/api/auth/list-sessions' },
        { method: 'POST', path: '/api/auth/revoke-session' },
        { method: 'POST', path: '/api/auth/revoke-sessions' },
        { method: 'POST', path: '/api/auth/revoke-other-sessions' },
        { method: 'GET', path: '/api/auth/list-accounts' },
        { method: 'POST', path: '/api/auth/link-social' },
        { method: 'POST', path: '/api/auth/unlink-account' },
        { method: 'POST', path: '/api/auth/get-access-token' },
        { method: 'POST', path: '/api/auth/refresh-token' },
        { method: 'GET', path: '/api/auth/account-info' },
        { method: 'GET', path: '/api/auth/admin/list-users' },
        { method: 'POST', path: '/api/auth/admin/create-user' },
        { method: 'POST', path: '/api/auth/admin/update-user' },
        { method: 'POST', path: '/api/auth/admin/set-role' },
        { method: 'POST', path: '/api/auth/admin/set-user-password' },
        { method: 'POST', path: '/api/auth/admin/revoke-user-sessions' },
        { method: 'POST', path: '/api/auth/admin/ban-user' },
        { method: 'POST', path: '/api/auth/admin/unban-user' },
      ];

      for (const request of blockedRequests) {
        const response = await app.request(request.path, {
          method: request.method,
          headers: {
            'Content-Type': 'application/json',
            Origin: testOrigin,
          },
          ...(request.method === 'POST' ? { body: JSON.stringify({ name: 'Changed' }) } : {}),
        });

        expect(response.status, request.path).toBe(404);
        expect(response.headers.getSetCookie(), request.path).toEqual([]);
      }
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

      expect(signIn.ok, await signIn.clone().text()).toBe(true);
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

    it('rejects disabled users at sign-in and through sessions created before disabling', async () => {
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

      expect(signIn.ok, await signIn.clone().text()).toBe(true);

      const activeUser = await app.request('/api/v1/me?role=admin', {
        headers: { Cookie: cookies, Origin: testOrigin },
      });
      const activeUserBody = currentUserSuccessResponseSchema.parse(await activeUser.json());
      expect(activeUserBody.data).toMatchObject({
        id: testUserId,
        role: 'agent',
        status: 'active',
      });

      await database.db.update(user).set({ banned: true }).where(eq(user.id, testUserId));

      const staleSession = await app.request('/api/v1/me', {
        headers: { Cookie: cookies, Origin: testOrigin },
      });
      const staleSessionBody = apiErrorResponseSchema.parse(await staleSession.json());
      expect(staleSession.status).toBe(401);
      expect(staleSessionBody.error.code).toBe('UNAUTHORIZED');

      const disabledSignIn = await app.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: testOrigin,
        },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      });

      expect(disabledSignIn.ok).toBe(false);
      expect(disabledSignIn.headers.getSetCookie().join(';')).not.toContain(
        'better-auth.session_token=',
      );
    });
  });
}
