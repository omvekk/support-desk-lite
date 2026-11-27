import {
  type CurrentUser,
  currentUserSuccessResponseSchema,
  ticketAssignableAgentsSuccessResponseSchema,
  ticketAssigneeUpdateSuccessResponseSchema,
  ticketCreateSuccessResponseSchema,
  ticketDetailSuccessResponseSchema,
} from '@repo/contracts';
import { account, createDbClient, roundRobinState, ticket, ticketEvent, user } from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createCurrentUserResolver } from '../auth/identity.js';
import { createAuth } from '../auth/index.js';
import { readIsolatedTestDatabaseUrl } from '../testing/isolated-test-env.js';
import { userDatabaseFixture } from '../testing/user-database-fixture.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const webOrigin = 'http://localhost:3410';
const agentPassword = 'agent-05-current-password';
const adminPassword = 'agent-05-admin-password';
const authConfig = {
  BETTER_AUTH_SECRET: 'agent-05-test-secret-with-at-least-32-characters',
  BETTER_AUTH_URL: 'http://localhost:4410',
  WEB_ORIGIN: webOrigin,
  rateLimit: { enabled: false },
};

if (!testDatabaseUrl) {
  describe.skip('Agent re-enablement HTTP integration', () => {});
} else {
  describe('Agent re-enablement HTTP integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const adminId = `agent-05-admin-${suffix}`;
    const customerId = `agent-05-customer-${suffix}`;
    const otherAgentId = `agent-05-other-${suffix}`;
    const agentId = `zz-agent-05-target-${suffix}`;
    const pointerId = `zz-agent-05-${suffix}`;
    const fixtureUsers: CurrentUser[] = [
      {
        id: adminId,
        name: 'Agent 05 Admin',
        email: `agent-05-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
      {
        id: customerId,
        name: 'Agent 05 Customer',
        email: `agent-05-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: otherAgentId,
        name: 'Agent 05 Other Agent',
        email: `agent-05-other-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: agentId,
        name: 'Agent 05 Re-enabled Agent',
        email: `agent-05-target-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
    ];
    const fixtureUserIds = fixtureUsers.map(({ id }) => id);
    const ticketIds: string[] = [];
    let adminCookie = '';
    let previousRoundRobinState:
      | { id: number; lastAgentId: string | null; updatedAt: Date }
      | undefined;
    const auth = createAuth(database.db, authConfig);
    const authenticatedResolver = createCurrentUserResolver(auth, database.db);
    const resolveCurrentUser = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-agent-05-user');
      return id
        ? (fixtureUsers.find((fixture) => fixture.id === id) ?? null)
        : authenticatedResolver(request);
    };
    const app = createApp(webOrigin, auth.handler, resolveCurrentUser, {
      auth,
      database: database.db,
      businessWritesAllowed: true,
      analysisQueue: { add: async () => undefined },
    });
    const readOnlyApp = createApp(webOrigin, auth.handler, resolveCurrentUser, {
      auth,
      database: database.db,
      businessWritesAllowed: false,
    });

    function headers(userId: string) {
      return { 'x-agent-05-user': userId, ...(userId === adminId ? { Cookie: adminCookie } : {}) };
    }

    async function createAssignedTicket(subject: string) {
      const [created] = await database.db
        .insert(ticket)
        .values({
          customerId,
          assigneeId: agentId,
          subject,
          status: 'open',
          category: 'other',
          priority: 'medium',
        })
        .returning({ id: ticket.id });
      if (!created) throw new Error(`Could not create Agent 05 ticket: ${subject}`);
      ticketIds.push(created.id);
      return created.id;
    }

    async function signIn(email: string, password = agentPassword) {
      const response = await app.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Origin: webOrigin },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) throw new Error(`Agent 05 sign-in failed: ${await response.text()}`);
      return response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';', 1)[0])
        .join('; ');
    }

    async function patchAssignee(ticketId: string, assigneeId: string) {
      return app.request(`/api/v1/tickets/${ticketId}/assignee`, {
        method: 'PATCH',
        headers: { ...headers(adminId), 'content-type': 'application/json' },
        body: JSON.stringify({ assigneeId }),
      });
    }

    beforeAll(async () => {
      [previousRoundRobinState] = await database.db
        .select()
        .from(roundRobinState)
        .where(eq(roundRobinState.id, 1));
      const now = new Date();
      await database.db.insert(user).values(
        fixtureUsers.map((fixture) => ({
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
      const adminSignIn = await app.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Origin: webOrigin },
        body: JSON.stringify({ email: fixtureUsers[0]?.email, password: adminPassword }),
      });
      if (!adminSignIn.ok) throw new Error(`Admin sign-in failed: ${await adminSignIn.text()}`);
      adminCookie = adminSignIn.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';', 1)[0])
        .join('; ');
      const passwordHash = await authContext.password.hash(agentPassword);
      await database.db.insert(account).values({
        id: crypto.randomUUID(),
        accountId: agentId,
        providerId: 'credential',
        userId: agentId,
        password: passwordHash,
        createdAt: now,
        updatedAt: now,
      });
    });

    afterAll(async () => {
      if (ticketIds.length > 0) {
        await database.db.delete(ticket).where(inArray(ticket.id, ticketIds));
      }
      await database.db.delete(user).where(inArray(user.id, fixtureUserIds));
      if (previousRoundRobinState) {
        await database.db
          .update(roundRobinState)
          .set({
            lastAgentId: previousRoundRobinState.lastAgentId,
            updatedAt: previousRoundRobinState.updatedAt,
          })
          .where(eq(roundRobinState.id, previousRoundRobinState.id));
      } else {
        await database.db.delete(roundRobinState).where(eq(roundRobinState.id, 1));
      }
      await database.pool.end();
    });

    it('restores sign-in and future assignment while preserving revoked sessions and handed-off tickets', async () => {
      const firstTicketId = await createAssignedTicket('Agent 05 ticket stays unassigned');
      const secondTicketId = await createAssignedTicket(
        'Agent 05 ticket stays with current Assignee',
      );
      await database.db
        .insert(roundRobinState)
        .values({ id: 1, lastAgentId: pointerId, updatedAt: new Date('2026-10-10T00:00:00.000Z') })
        .onConflictDoUpdate({
          target: roundRobinState.id,
          set: { lastAgentId: pointerId, updatedAt: new Date('2026-10-10T00:00:00.000Z') },
        });

      const documentResponse = await app.request('/api/v1/openapi.json');
      const document = (await documentResponse.json()) as {
        paths?: Record<
          string,
          Record<string, { operationId?: string; responses?: Record<string, unknown> }>
        >;
      };
      expect(document.paths?.['/api/v1/agents/{agentId}/enable']?.post?.operationId).toBe(
        'enableAgentAccount',
      );
      expect(
        document.paths?.['/api/v1/agents/{agentId}/enable']?.post?.responses?.['400'],
      ).toBeDefined();

      expect(
        (await app.request(`/api/v1/agents/${agentId}/enable`, { method: 'POST' })).status,
      ).toBe(401);
      const invalidId = await app.request(`/api/v1/agents/${'x'.repeat(256)}/enable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      expect(invalidId.status).toBe(400);
      expect((await invalidId.json()).error.code).toBe('VALIDATION_ERROR');
      for (const callerId of [otherAgentId, customerId]) {
        expect(
          (
            await app.request(`/api/v1/agents/${agentId}/enable`, {
              method: 'POST',
              headers: headers(callerId),
            })
          ).status,
        ).toBe(403);
      }
      for (const targetId of [adminId, customerId]) {
        expect(
          (
            await app.request(`/api/v1/agents/${targetId}/enable`, {
              method: 'POST',
              headers: headers(adminId),
            })
          ).status,
        ).toBe(404);
      }
      const readOnly = await readOnlyApp.request(`/api/v1/agents/${agentId}/enable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      expect(readOnly.status).toBe(403);
      expect((await readOnly.json()).error.code).toBe('READ_ONLY_MODE');

      const oldSessions = [
        await signIn(fixtureUsers.find((fixture) => fixture.id === agentId)?.email ?? ''),
        await signIn(fixtureUsers.find((fixture) => fixture.id === agentId)?.email ?? ''),
      ];
      const disableResponse = await app.request(`/api/v1/agents/${agentId}/disable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      expect(disableResponse.status).toBe(200);
      expect(await disableResponse.json()).toMatchObject({
        success: true,
        data: { id: agentId, status: 'disabled', releasedTicketCount: 2 },
      });
      for (const cookie of oldSessions) {
        expect(
          (
            await app.request('/api/v1/me', {
              headers: { Cookie: cookie, Origin: webOrigin },
            })
          ).status,
        ).toBe(401);
      }
      const disabledSignIn = await app.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Origin: webOrigin },
        body: JSON.stringify({
          email: fixtureUsers.find((fixture) => fixture.id === agentId)?.email,
          password: agentPassword,
        }),
      });
      expect(disabledSignIn.status).toBe(401);

      const transferResponse = await patchAssignee(secondTicketId, otherAgentId);
      expect(transferResponse.status).toBe(200);
      ticketAssigneeUpdateSuccessResponseSchema.parse(await transferResponse.json());

      const beforeEnable = await Promise.all(
        [firstTicketId, secondTicketId].map(async (id) => {
          const response = await app.request(`/api/v1/tickets/${id}`, {
            headers: headers(adminId),
          });
          return ticketDetailSuccessResponseSchema.parse(await response.json()).data;
        }),
      );
      const [pointerBeforeEnable] = await database.db
        .select({ lastAgentId: roundRobinState.lastAgentId })
        .from(roundRobinState)
        .where(eq(roundRobinState.id, 1));

      const enableResponse = await app.request(`/api/v1/agents/${agentId}/enable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      expect(enableResponse.status).toBe(200);
      expect(await enableResponse.json()).toMatchObject({
        success: true,
        data: { id: agentId, status: 'active' },
      });
      const repeatedEnableResponse = await app.request(`/api/v1/agents/${agentId}/enable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      expect(repeatedEnableResponse.status).toBe(200);
      expect(await repeatedEnableResponse.json()).toMatchObject({
        success: true,
        data: { id: agentId, status: 'active' },
      });

      const [pointerAfterEnable] = await database.db
        .select({ lastAgentId: roundRobinState.lastAgentId })
        .from(roundRobinState)
        .where(eq(roundRobinState.id, 1));
      expect(pointerAfterEnable).toEqual(pointerBeforeEnable);

      for (const cookie of oldSessions) {
        expect(
          (
            await app.request('/api/v1/me', {
              headers: { Cookie: cookie, Origin: webOrigin },
            })
          ).status,
        ).toBe(401);
      }
      const freshSession = await signIn(
        fixtureUsers.find((fixture) => fixture.id === agentId)?.email ?? '',
      );
      const freshIdentityResponse = await app.request('/api/v1/me', {
        headers: { Cookie: freshSession, Origin: webOrigin },
      });
      expect(freshIdentityResponse.status).toBe(200);
      expect(
        currentUserSuccessResponseSchema.parse(await freshIdentityResponse.json()).data,
      ).toMatchObject({
        id: agentId,
        role: 'agent',
      });

      const afterEnable = await Promise.all(
        [firstTicketId, secondTicketId].map(async (id) => {
          const response = await app.request(`/api/v1/tickets/${id}`, {
            headers: headers(adminId),
          });
          return ticketDetailSuccessResponseSchema.parse(await response.json()).data;
        }),
      );
      expect(
        afterEnable.map(({ ticket: ticketData, events }) => ({
          assigneeName: ticketData.assigneeName,
          status: ticketData.status,
          eventTypes: events.map((event) => event.type),
        })),
      ).toEqual(
        beforeEnable.map(({ ticket: ticketData, events }) => ({
          assigneeName: ticketData.assigneeName,
          status: ticketData.status,
          eventTypes: events.map((event) => event.type),
        })),
      );
      expect(afterEnable[0]?.ticket.assigneeName).toBeNull();
      expect(afterEnable[1]?.ticket.assigneeName).toBe('Agent 05 Other Agent');
      expect(
        afterEnable[0]?.events.filter((event) => event.type === 'agent_disabled'),
      ).toHaveLength(1);
      expect(
        afterEnable[1]?.events.filter((event) => event.type === 'agent_disabled'),
      ).toHaveLength(1);

      const assignableResponse = await app.request(`/api/v1/tickets/${firstTicketId}/assignees`, {
        headers: headers(adminId),
      });
      expect(
        ticketAssignableAgentsSuccessResponseSchema.parse(await assignableResponse.json()).data
          .agents,
      ).toContainEqual({ id: agentId, name: 'Agent 05 Re-enabled Agent' });
      const manualAssignment = await patchAssignee(firstTicketId, agentId);
      expect(manualAssignment.status).toBe(200);
      expect(
        ticketAssigneeUpdateSuccessResponseSchema.parse(await manualAssignment.json()).data,
      ).toMatchObject({
        assigneeId: agentId,
      });

      const roundRobinResponse = await app.request('/api/v1/tickets', {
        method: 'POST',
        headers: { ...headers(customerId), 'content-type': 'application/json' },
        body: JSON.stringify({
          subject: 'Agent 05 Round Robin after re-enablement',
          description: 'The re-enabled Agent can receive new tickets.',
        }),
      });
      expect(roundRobinResponse.status).toBe(201);
      const roundRobinTicket = ticketCreateSuccessResponseSchema.parse(
        await roundRobinResponse.json(),
      ).data;
      ticketIds.push(roundRobinTicket.id);
      const roundRobinDetailResponse = await app.request(`/api/v1/tickets/${roundRobinTicket.id}`, {
        headers: headers(adminId),
      });
      expect(
        ticketDetailSuccessResponseSchema.parse(await roundRobinDetailResponse.json()).data.ticket,
      ).toMatchObject({ assigneeName: 'Agent 05 Re-enabled Agent' });
      const eventsInDatabase = await database.db
        .select({ type: ticketEvent.type })
        .from(ticketEvent)
        .where(inArray(ticketEvent.ticketId, [firstTicketId, secondTicketId]));
      expect(eventsInDatabase.filter(({ type }) => type === 'agent_disabled')).toHaveLength(2);
      expect(eventsInDatabase.filter(({ type }) => type === 'assigned')).toHaveLength(2);
    });

    it('revokes a legacy session before re-enabling a Disabled Agent', async () => {
      const email = fixtureUsers.find((fixture) => fixture.id === agentId)?.email ?? '';
      const legacyCookie = await signIn(email);

      await database.db.update(user).set({ banned: true }).where(eq(user.id, agentId));
      expect(
        (
          await app.request('/api/v1/me', {
            headers: { Cookie: legacyCookie, Origin: webOrigin },
          })
        ).status,
      ).toBe(401);

      const enableResponse = await app.request(`/api/v1/agents/${agentId}/enable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      expect(enableResponse.status).toBe(200);

      expect(
        (
          await app.request('/api/v1/me', {
            headers: { Cookie: legacyCookie, Origin: webOrigin },
          })
        ).status,
      ).toBe(401);

      const currentCookie = await signIn(email);
      expect(
        (
          await app.request('/api/v1/me', {
            headers: { Cookie: currentCookie, Origin: webOrigin },
          })
        ).status,
      ).toBe(200);

      const repeatedEnableResponse = await app.request(`/api/v1/agents/${agentId}/enable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      expect(repeatedEnableResponse.status).toBe(200);
      expect(
        (
          await app.request('/api/v1/me', {
            headers: { Cookie: currentCookie, Origin: webOrigin },
          })
        ).status,
      ).toBe(200);
    });
  });
}
