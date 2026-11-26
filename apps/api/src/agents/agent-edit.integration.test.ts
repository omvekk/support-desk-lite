import { type CurrentUser, ticketDetailSuccessResponseSchema } from '@repo/contracts';
import { account, createDbClient, ticket, ticketEvent, ticketMessage, user } from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createCurrentUserResolver } from '../auth/identity.js';
import { createAuth } from '../auth/index.js';
import { readIsolatedTestDatabaseUrl } from '../testing/isolated-test-env.js';
import { userDatabaseFixture } from '../testing/user-database-fixture.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const webOrigin = 'http://localhost:3410';
const authConfig = {
  BETTER_AUTH_SECRET: 'agent-03-test-secret-with-at-least-32-characters',
  BETTER_AUTH_URL: 'http://localhost:4410',
  WEB_ORIGIN: webOrigin,
  rateLimit: { enabled: false },
};
const agentPassword = 'agent-03-current-password';
const adminPassword = 'agent-03-admin-password';

if (!testDatabaseUrl) {
  describe.skip('Agent account edit HTTP integration', () => {});
} else {
  describe('Agent account edit HTTP integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const adminId = `agent-03-admin-${suffix}`;
    const agentId = `agent-03-agent-${suffix}`;
    const disabledAgentId = `agent-03-disabled-agent-${suffix}`;
    const customerId = `agent-03-customer-${suffix}`;
    const ticketIds: string[] = [];
    const fixtureUserIds = [adminId, agentId, disabledAgentId, customerId];
    let adminCookie = '';
    const fixtures: CurrentUser[] = [
      {
        id: adminId,
        name: 'Agent 03 Admin',
        email: `agent-03-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
      {
        id: agentId,
        name: 'Agent 03 Original Name',
        email: `agent-03-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: disabledAgentId,
        name: 'Agent 03 Disabled Agent',
        email: `agent-03-disabled-${suffix}@example.test`,
        role: 'agent',
        status: 'disabled',
      },
      {
        id: customerId,
        name: 'Agent 03 Customer',
        email: `agent-03-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
    ];
    const auth = createAuth(database.db, authConfig);
    const authenticatedResolver = createCurrentUserResolver(auth, database.db);
    const resolveCurrentUser = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-agent-03-user');
      if (id) return fixtures.find((entry) => entry.id === id) ?? null;
      return authenticatedResolver(request);
    };
    const app = createApp(webOrigin, auth.handler, resolveCurrentUser, {
      auth,
      database: database.db,
      businessWritesAllowed: true,
    });
    const readOnlyApp = createApp(webOrigin, auth.handler, resolveCurrentUser, {
      auth,
      database: database.db,
      businessWritesAllowed: false,
    });

    function adminHeaders() {
      return { 'x-agent-03-user': adminId, Cookie: adminCookie };
    }

    async function signIn(email = fixtures[1]?.email ?? '', password = agentPassword) {
      const response = await app.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Origin: webOrigin },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) throw new Error(`Agent sign-in failed: ${await response.text()}`);
      return response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';', 1)[0])
        .join('; ');
    }

    beforeAll(async () => {
      const now = new Date();
      await database.db.insert(user).values(
        fixtures.map((fixture) => ({
          ...userDatabaseFixture(fixture),
          emailVerified: true,
          createdAt: now,
          updatedAt: now,
        })),
      );
      const authContext = await auth.$context;
      await database.db.insert(account).values({
        id: crypto.randomUUID(),
        accountId: adminId,
        providerId: 'credential',
        userId: adminId,
        password: await authContext.password.hash(adminPassword),
        createdAt: now,
        updatedAt: now,
      });
      await database.db.insert(account).values({
        id: crypto.randomUUID(),
        accountId: agentId,
        providerId: 'credential',
        userId: agentId,
        password: await authContext.password.hash(agentPassword),
        createdAt: now,
        updatedAt: now,
      });
      const adminSignIn = await app.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Origin: webOrigin },
        body: JSON.stringify({ email: fixtures[0]?.email, password: adminPassword }),
      });
      if (!adminSignIn.ok) throw new Error(`Admin sign-in failed: ${await adminSignIn.text()}`);
      adminCookie = adminSignIn.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';', 1)[0])
        .join('; ');
      await database.db.insert(account).values({
        id: crypto.randomUUID(),
        accountId: disabledAgentId,
        providerId: 'credential',
        userId: disabledAgentId,
        password: await authContext.password.hash(agentPassword),
        createdAt: now,
        updatedAt: now,
      });

      const [createdTicket] = await database.db
        .insert(ticket)
        .values({
          customerId,
          assigneeId: agentId,
          subject: 'Agent name history fixture',
          status: 'open',
          category: 'other',
          priority: 'medium',
        })
        .returning({ id: ticket.id });
      if (!createdTicket) throw new Error('Agent edit ticket fixture was not created');
      ticketIds.push(createdTicket.id);
      await database.db.insert(ticketMessage).values({
        ticketId: createdTicket.id,
        authorId: agentId,
        visibility: 'public',
        body: 'Historical reply by this Agent',
      });
      await database.db.insert(ticketEvent).values({
        ticketId: createdTicket.id,
        type: 'assigned',
        actorUserId: adminId,
        previousValue: null,
        newValue: agentId,
      });
    });

    afterAll(async () => {
      if (ticketIds.length > 0) {
        await database.db.delete(ticket).where(inArray(ticket.id, ticketIds));
      }
      await database.db.delete(user).where(inArray(user.id, fixtureUserIds));
      await database.pool.end();
    });

    it('renames an Agent in current and historical views while preserving identity and sessions', async () => {
      const existingSession = await signIn();
      const originalEmail = fixtures[1]?.email ?? '';
      const response = await app.request(`/api/v1/agents/${agentId}`, {
        method: 'PATCH',
        headers: { ...adminHeaders(), 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Corrected Agent Name', email: originalEmail }),
      });
      const body = (await response.json()) as {
        success?: boolean;
        data?: { id?: string; name?: string; email?: string; status?: string };
      };

      expect(response.status).toBe(200);
      expect(body).toMatchObject({
        success: true,
        data: {
          id: agentId,
          name: 'Corrected Agent Name',
          email: originalEmail,
          status: 'active',
        },
      });

      const searchResponse = await app.request('/api/v1/agents?search=Corrected%20Agent%20Name', {
        headers: adminHeaders(),
      });
      const search = (await searchResponse.json()) as {
        data?: { items?: Array<{ id: string; name: string }> };
      };
      expect(searchResponse.status).toBe(200);
      expect(search.data?.items).toContainEqual(
        expect.objectContaining({ id: agentId, name: 'Corrected Agent Name' }),
      );

      const sessionResponse = await app.request('/api/v1/me', {
        headers: { Cookie: existingSession, Origin: webOrigin },
      });
      expect(sessionResponse.status).toBe(200);
      expect(await sessionResponse.json()).toMatchObject({
        success: true,
        data: { id: agentId, name: 'Corrected Agent Name', role: 'agent' },
      });

      const detailResponse = await app.request(`/api/v1/tickets/${ticketIds[0]}`, {
        headers: adminHeaders(),
      });
      const detail = ticketDetailSuccessResponseSchema.parse(await detailResponse.json());
      expect(detail.data.ticket).toMatchObject({
        assigneeId: agentId,
        assigneeName: 'Corrected Agent Name',
      });
      expect(detail.data.events).toContainEqual(
        expect.objectContaining({ type: 'assigned', assigneeName: 'Corrected Agent Name' }),
      );

      const messagesResponse = await app.request(`/api/v1/tickets/${ticketIds[0]}/messages`, {
        headers: adminHeaders(),
      });
      const messages = (await messagesResponse.json()) as {
        data?: { messages?: Array<{ body: string; authorName: string }> };
      };
      expect(messages.data?.messages).toContainEqual(
        expect.objectContaining({
          body: 'Historical reply by this Agent',
          authorName: 'Corrected Agent Name',
        }),
      );
    });

    it('rejects an email held by another role without changing the profile or revoking sessions', async () => {
      const existingSession = await signIn();
      const agentEmail = fixtures[1]?.email ?? '';
      const beforeResponse = await app.request(
        `/api/v1/agents?search=${encodeURIComponent(agentEmail)}`,
        { headers: adminHeaders() },
      );
      const before = (await beforeResponse.json()) as {
        data?: { items?: Array<{ id: string; name: string; email: string; status: string }> };
      };
      const agentBefore = before.data?.items?.find((item) => item.id === agentId);
      if (!agentBefore) throw new Error('Agent profile fixture was not listed');
      for (const fixture of fixtures.filter((candidate) => candidate.id !== agentId)) {
        const response = await app.request(`/api/v1/agents/${agentId}`, {
          method: 'PATCH',
          headers: { ...adminHeaders(), 'content-type': 'application/json' },
          body: JSON.stringify({ name: 'Must Not Be Applied', email: fixture.email }),
        });
        const error = (await response.json()) as {
          success?: boolean;
          error?: { code?: string };
        };

        expect(response.status).toBe(409);
        expect(error).toMatchObject({ success: false, error: { code: 'CONFLICT' } });
      }

      const listResponse = await app.request(
        `/api/v1/agents?search=${encodeURIComponent(agentEmail)}`,
        { headers: adminHeaders() },
      );
      const list = (await listResponse.json()) as {
        data?: { items?: Array<{ id: string; name: string; email: string }> };
      };
      expect(list.data?.items).toContainEqual(agentBefore);

      const sessionResponse = await app.request('/api/v1/me', {
        headers: { Cookie: existingSession, Origin: webOrigin },
      });
      expect(sessionResponse.status).toBe(200);
    });

    it('limits profile edits to full-business Admins targeting Agent accounts', async () => {
      const body = JSON.stringify({ name: 'Denied Profile Edit' });
      const anonymous = await app.request(`/api/v1/agents/${agentId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body,
      });
      expect(anonymous.status).toBe(401);

      for (const callerId of [agentId, customerId]) {
        const denied = await app.request(`/api/v1/agents/${agentId}`, {
          method: 'PATCH',
          headers: {
            'x-agent-03-user': callerId,
            'content-type': 'application/json',
          },
          body,
        });
        expect(denied.status).toBe(403);
      }

      for (const targetId of [adminId, customerId]) {
        const notAgent = await app.request(`/api/v1/agents/${targetId}`, {
          method: 'PATCH',
          headers: { ...adminHeaders(), 'content-type': 'application/json' },
          body,
        });
        expect(notAgent.status).toBe(404);
      }

      const readOnly = await readOnlyApp.request(`/api/v1/agents/${agentId}`, {
        method: 'PATCH',
        headers: { ...adminHeaders(), 'content-type': 'application/json' },
        body,
      });
      expect(readOnly.status).toBe(403);
      expect((await readOnly.json()).error.code).toBe('READ_ONLY_MODE');
    });

    it('limits password resets to full-business Admins targeting Agent accounts', async () => {
      const body = JSON.stringify({ password: 'agent-03-admin-reset-password' });
      const anonymous = await app.request(`/api/v1/agents/${agentId}/password`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
      });
      expect(anonymous.status).toBe(401);

      for (const callerId of [agentId, customerId]) {
        const denied = await app.request(`/api/v1/agents/${agentId}/password`, {
          method: 'POST',
          headers: {
            'x-agent-03-user': callerId,
            'content-type': 'application/json',
          },
          body,
        });
        expect(denied.status).toBe(403);
      }

      for (const targetId of [adminId, customerId]) {
        const notAgent = await app.request(`/api/v1/agents/${targetId}/password`, {
          method: 'POST',
          headers: { ...adminHeaders(), 'content-type': 'application/json' },
          body,
        });
        expect(notAgent.status).toBe(404);
      }

      const readOnly = await readOnlyApp.request(`/api/v1/agents/${agentId}/password`, {
        method: 'POST',
        headers: { ...adminHeaders(), 'content-type': 'application/json' },
        body,
      });
      expect(readOnly.status).toBe(403);
      expect((await readOnly.json()).error.code).toBe('READ_ONLY_MODE');
    });

    it('allows edits and password resets on a Disabled Agent without enabling the account', async () => {
      const updatedEmail = `agent-03-disabled-updated-${suffix}@example.test`;
      const editResponse = await app.request(`/api/v1/agents/${disabledAgentId}`, {
        method: 'PATCH',
        headers: { ...adminHeaders(), 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Prepared Disabled Agent', email: updatedEmail }),
      });
      expect(editResponse.status).toBe(200);
      expect(await editResponse.json()).toMatchObject({
        success: true,
        data: {
          id: disabledAgentId,
          name: 'Prepared Disabled Agent',
          email: updatedEmail,
          status: 'disabled',
        },
      });

      const resetResponse = await app.request(`/api/v1/agents/${disabledAgentId}/password`, {
        method: 'POST',
        headers: { ...adminHeaders(), 'content-type': 'application/json' },
        body: JSON.stringify({ password: 'agent-03-disabled-replacement' }),
      });
      expect(resetResponse.status).toBe(200);
      expect(await resetResponse.json()).toMatchObject({
        success: true,
        data: { id: disabledAgentId, email: updatedEmail, status: 'disabled' },
      });
    });

    it('changes the login email only after revoking every existing session', async () => {
      const firstSession = await signIn();
      const secondSession = await signIn();
      const oldEmail = fixtures[1]?.email ?? '';
      const updatedEmail = `agent-03-updated-${suffix}@example.test`;
      const response = await app.request(`/api/v1/agents/${agentId}`, {
        method: 'PATCH',
        headers: { ...adminHeaders(), 'content-type': 'application/json' },
        body: JSON.stringify({ email: updatedEmail }),
      });
      const body = (await response.json()) as {
        success?: boolean;
        data?: { id?: string; name?: string; email?: string; status?: string };
      };

      expect(response.status).toBe(200);
      expect(body.data).toMatchObject({ id: agentId, email: updatedEmail, status: 'active' });
      for (const cookie of [firstSession, secondSession]) {
        const oldSessionResponse = await app.request('/api/v1/me', {
          headers: { Cookie: cookie, Origin: webOrigin },
        });
        expect(oldSessionResponse.status).toBe(401);
      }

      const oldCredentials = await app.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Origin: webOrigin },
        body: JSON.stringify({ email: oldEmail, password: agentPassword }),
      });
      expect(oldCredentials.ok).toBe(false);

      const newSession = await signIn(updatedEmail);
      const newIdentity = await app.request('/api/v1/me', {
        headers: { Cookie: newSession, Origin: webOrigin },
      });
      expect(newIdentity.status).toBe(200);
      expect(await newIdentity.json()).toMatchObject({
        success: true,
        data: { id: agentId, email: updatedEmail, role: 'agent' },
      });
    });

    it('reports a concurrent email uniqueness conflict as 409', async () => {
      const concurrentSuffix = crypto.randomUUID();
      const firstId = `agent-03-concurrent-a-${concurrentSuffix}`;
      const secondId = `agent-03-concurrent-b-${concurrentSuffix}`;
      const targetEmail = `agent-03-racing-${concurrentSuffix}@example.test`;
      const now = new Date();
      fixtureUserIds.push(firstId, secondId);
      await database.db.insert(user).values([
        {
          id: firstId,
          name: 'Concurrent Agent A',
          email: `${firstId}@example.test`,
          role: 'agent',
          banned: false,
          emailVerified: true,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: secondId,
          name: 'Concurrent Agent B',
          email: `${secondId}@example.test`,
          role: 'agent',
          banned: false,
          emailVerified: true,
          createdAt: now,
          updatedAt: now,
        },
      ]);

      const updateEmail = (id: string) =>
        app.request(`/api/v1/agents/${id}`, {
          method: 'PATCH',
          headers: { ...adminHeaders(), 'content-type': 'application/json' },
          body: JSON.stringify({ email: targetEmail }),
        });
      const responses = await Promise.all([updateEmail(firstId), updateEmail(secondId)]);
      expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
      expect(
        await database.db.select({ id: user.id }).from(user).where(eq(user.email, targetEmail)),
      ).toHaveLength(1);
    });

    it('resets a password, revokes all sessions and accepts only the replacement credential', async () => {
      const currentEmail = `agent-03-updated-${suffix}@example.test`;
      const firstSession = await signIn(currentEmail);
      const secondSession = await signIn(currentEmail);
      const replacementPassword = 'agent-03-replacement-password';
      const response = await app.request(`/api/v1/agents/${agentId}/password`, {
        method: 'POST',
        headers: { ...adminHeaders(), 'content-type': 'application/json' },
        body: JSON.stringify({ password: replacementPassword }),
      });
      const responseBody = await response.text();

      expect(response.status).toBe(200);
      expect(responseBody).not.toContain(replacementPassword);
      expect(responseBody).not.toMatch(/password|credential/i);
      expect(responseBody).toContain(agentId);
      for (const cookie of [firstSession, secondSession]) {
        const oldSessionResponse = await app.request('/api/v1/me', {
          headers: { Cookie: cookie, Origin: webOrigin },
        });
        expect(oldSessionResponse.status).toBe(401);
      }

      const oldCredentials = await app.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Origin: webOrigin },
        body: JSON.stringify({ email: currentEmail, password: agentPassword }),
      });
      expect(oldCredentials.ok).toBe(false);

      const replacementSession = await signIn(currentEmail, replacementPassword);
      const identity = await app.request('/api/v1/me', {
        headers: { Cookie: replacementSession, Origin: webOrigin },
      });
      expect(identity.status).toBe(200);
      expect(await identity.json()).toMatchObject({
        success: true,
        data: { id: agentId, email: currentEmail, role: 'agent' },
      });
    });

    it('documents profile updates and password resets in OpenAPI', async () => {
      const response = await app.request('/api/v1/openapi.json');
      const document = (await response.json()) as {
        paths: Record<
          string,
          {
            patch?: { operationId?: string };
            post?: { operationId?: string };
          }
        >;
      };

      expect(document.paths['/api/v1/agents/{agentId}']?.patch?.operationId).toBe(
        'updateAgentAccount',
      );
      expect(document.paths['/api/v1/agents/{agentId}/password']?.post?.operationId).toBe(
        'resetAgentAccountPassword',
      );
    });
  });
}
