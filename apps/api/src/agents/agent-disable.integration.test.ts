import {
  type CurrentUser,
  ticketCreateSuccessResponseSchema,
  ticketDetailSuccessResponseSchema,
} from '@repo/contracts';
import {
  account,
  createDbClient,
  roundRobinState,
  session,
  ticket,
  user,
  userAccountStatus,
} from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { createCurrentUserResolver } from '../auth/identity.js';
import { createAuth } from '../auth/index.js';
import { readIsolatedTestDatabaseUrl } from '../testing/isolated-test-env.js';
import { userDatabaseFixture } from '../testing/user-database-fixture.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const webOrigin = 'http://localhost:3410';
const agentPassword = 'agent-04-current-password';
const adminPassword = 'agent-04-admin-password';
const authConfig = {
  BETTER_AUTH_SECRET: 'agent-04-test-secret-with-at-least-32-characters',
  BETTER_AUTH_URL: 'http://localhost:4410',
  WEB_ORIGIN: webOrigin,
  rateLimit: { enabled: false },
};

if (!testDatabaseUrl) {
  describe.skip('Agent disable HTTP integration', () => {});
} else {
  describe('Agent disable HTTP integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const adminId = `agent-04-admin-${suffix}`;
    const beforeAgentId = `agent-04-a-before-${suffix}`;
    const agentId = `agent-04-m-target-${suffix}`;
    const otherAgentId = `agent-04-z-other-${suffix}`;
    const customerId = `agent-04-customer-${suffix}`;
    const fixtureUserIds = [adminId, beforeAgentId, agentId, otherAgentId, customerId];
    const ticketIds: string[] = [];
    const ticketIdsByKey = new Map<string, string>();
    let adminCookie = '';
    let previousAgentStatuses: Array<{ id: string; status: 'active' | 'disabled' }> = [];
    let previousRoundRobinState:
      | { id: number; lastAgentId: string | null; updatedAt: Date }
      | undefined;
    const activityAt = new Date('2026-10-14T08:30:00.000Z');
    const fixtures: CurrentUser[] = [
      {
        id: adminId,
        name: 'Agent 04 Admin',
        email: `agent-04-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
      {
        id: beforeAgentId,
        name: 'Agent 04 Before Agent',
        email: `agent-04-before-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: agentId,
        name: 'Agent 04 Former Agent',
        email: `agent-04-target-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: otherAgentId,
        name: 'Agent 04 Other Agent',
        email: `agent-04-other-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: customerId,
        name: 'Agent 04 Customer',
        email: `agent-04-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
    ];
    const auth = createAuth(database.db, authConfig);
    const authenticatedResolver = createCurrentUserResolver(auth, database.db);
    const resolveCurrentUser = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-agent-04-user');
      return id
        ? (fixtures.find((entry) => entry.id === id) ?? null)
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
      return { 'x-agent-04-user': userId, ...(userId === adminId ? { Cookie: adminCookie } : {}) };
    }

    async function createTicketFixture(
      id: string,
      assigneeId: string | null,
      status: 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed',
    ) {
      const [created] = await database.db
        .insert(ticket)
        .values({
          customerId,
          assigneeId,
          subject: `Agent 04 ${id}`,
          status,
          category: 'other',
          priority: 'medium',
          createdAt: activityAt,
          customerUpdatedAt: activityAt,
          supportUpdatedAt: activityAt,
        })
        .returning({ id: ticket.id });
      if (!created) throw new Error(`Agent 04 ${id} ticket fixture was not created`);
      ticketIds.push(created.id);
      ticketIdsByKey.set(id, created.id);
      return created.id;
    }

    async function createAgentFixture(id: string, status: 'active' | 'disabled') {
      const fixture: CurrentUser = {
        id,
        name: `Agent 04 ${id}`,
        email: `${id}@example.test`,
        role: 'agent',
        status,
      };
      fixtures.push(fixture);
      fixtureUserIds.push(id);
      await database.db.insert(user).values({
        ...userDatabaseFixture(fixture),
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      return fixture;
    }

    async function signIn(email: string, password = agentPassword) {
      const response = await app.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Origin: webOrigin },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) throw new Error(`Agent 04 sign-in failed: ${await response.text()}`);
      return response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';', 1)[0])
        .join('; ');
    }

    async function waitForDatabaseCondition(
      condition: () => Promise<boolean>,
      description: string,
    ) {
      for (let attempt = 0; attempt < 300; attempt += 1) {
        if (await condition()) return;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      throw new Error(`Timed out waiting for ${description}`);
    }

    async function waitForAdvisoryGate(lockClass: number, lockObject: number, description: string) {
      await waitForDatabaseCondition(async () => {
        const result = await database.pool.query<{ count: number }>(
          `SELECT count(*)::int AS count
             FROM pg_locks
            WHERE locktype = 'advisory'
              AND classid = $1
              AND objid = $2
              AND NOT granted`,
          [lockClass, lockObject],
        );
        return (result.rows[0]?.count ?? 0) > 0;
      }, description);
    }

    async function waitForBlockedStatement(queryFragment: string, description: string) {
      await waitForDatabaseCondition(async () => {
        const result = await database.pool.query<{ count: number }>(
          `SELECT count(*)::int AS count
             FROM pg_stat_activity
            WHERE datname = current_database()
              AND wait_event_type = 'Lock'
              AND query ILIKE $1`,
          [`%${queryFragment}%`],
        );
        return (result.rows[0]?.count ?? 0) > 0;
      }, description);
    }

    beforeAll(async () => {
      previousAgentStatuses = await database.db
        .select({ id: user.id, status: userAccountStatus })
        .from(user)
        .where(eq(user.role, 'agent'));
      [previousRoundRobinState] = await database.db
        .select()
        .from(roundRobinState)
        .where(eq(roundRobinState.id, 1));
      await database.db.update(user).set({ banned: true }).where(eq(user.role, 'agent'));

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
      await database.db
        .update(user)
        .set({ banned: false })
        .where(inArray(user.id, [beforeAgentId, agentId, otherAgentId]));
      const passwordHash = await authContext.password.hash(agentPassword);
      await database.db.insert(account).values(
        [agentId, beforeAgentId].map((id) => ({
          id: crypto.randomUUID(),
          accountId: id,
          providerId: 'credential',
          userId: id,
          password: passwordHash,
          createdAt: now,
          updatedAt: now,
        })),
      );
      await createTicketFixture('open', agentId, 'open');
      await createTicketFixture('in-progress', agentId, 'in_progress');
      await createTicketFixture('waiting-customer', agentId, 'waiting_customer');
      await createTicketFixture('resolved', agentId, 'resolved');
      await createTicketFixture('closed', agentId, 'closed');
      await createTicketFixture('other-agent', otherAgentId, 'open');
    });

    afterAll(async () => {
      if (ticketIds.length > 0) {
        await database.db.delete(ticket).where(inArray(ticket.id, ticketIds));
      }
      await database.db.delete(user).where(inArray(user.id, fixtureUserIds));
      if (previousAgentStatuses.length > 0) {
        await Promise.all(
          previousAgentStatuses.map(({ id, status }) =>
            database.db
              .update(user)
              .set({ banned: status === 'disabled' })
              .where(eq(user.id, id)),
          ),
        );
      }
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

    it('releases every non-Closed ticket while preserving state, other assignments, and Customer activity', async () => {
      await database.db
        .insert(roundRobinState)
        .values({ id: 1, lastAgentId: otherAgentId, updatedAt: activityAt })
        .onConflictDoUpdate({
          target: roundRobinState.id,
          set: { lastAgentId: otherAgentId, updatedAt: activityAt },
        });
      const firstSession = await signIn(
        fixtures.find((entry) => entry.id === agentId)?.email ?? '',
      );
      const secondSession = await signIn(
        fixtures.find((entry) => entry.id === agentId)?.email ?? '',
      );
      const response = await app.request(`/api/v1/agents/${agentId}/disable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body).toMatchObject({
        success: true,
        data: { id: agentId, status: 'disabled', releasedTicketCount: 4 },
      });

      for (const sessionCookie of [firstSession, secondSession]) {
        const sessionResponse = await app.request('/api/v1/me', {
          headers: { Cookie: sessionCookie, Origin: webOrigin },
        });
        expect(sessionResponse.status).toBe(401);
      }

      const failedSignIn = await app.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Origin: webOrigin },
        body: JSON.stringify({
          email: fixtures.find((entry) => entry.id === agentId)?.email,
          password: agentPassword,
        }),
      });
      expect(failedSignIn.status).toBe(401);

      const repeatedResponse = await app.request(`/api/v1/agents/${agentId}/disable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      expect(repeatedResponse.status).toBe(200);
      expect(await repeatedResponse.json()).toMatchObject({
        success: true,
        data: { id: agentId, status: 'disabled', releasedTicketCount: 0 },
      });

      const expectedTickets = [
        { key: 'open', subject: 'Agent 04 open', status: 'open', assigneeId: null },
        {
          key: 'in-progress',
          subject: 'Agent 04 in-progress',
          status: 'in_progress',
          assigneeId: null,
        },
        {
          key: 'waiting-customer',
          subject: 'Agent 04 waiting-customer',
          status: 'waiting_customer',
          assigneeId: null,
        },
        { key: 'resolved', subject: 'Agent 04 resolved', status: 'resolved', assigneeId: null },
        { key: 'closed', subject: 'Agent 04 closed', status: 'closed', assigneeId: agentId },
        {
          key: 'other-agent',
          subject: 'Agent 04 other-agent',
          status: 'open',
          assigneeId: otherAgentId,
        },
      ];

      for (const expected of expectedTickets) {
        const matchingId = ticketIdsByKey.get(expected.key);
        if (!matchingId) throw new Error(`Missing ticket fixture for ${expected.subject}`);

        const adminDetailResponse = await app.request(`/api/v1/tickets/${matchingId}`, {
          headers: headers(adminId),
        });
        expect(adminDetailResponse.status).toBe(200);
        const adminDetail = ticketDetailSuccessResponseSchema.parse(
          await adminDetailResponse.json(),
        );
        expect(adminDetail.data?.ticket).toMatchObject({
          subject: expected.subject,
          status: expected.status,
          assigneeId: expected.assigneeId,
        });

        if (expected.assigneeId === null) {
          expect(adminDetail.data.ticket.updatedAt).not.toBe(activityAt.toISOString());
          expect(adminDetail.data.events).toContainEqual(
            expect.objectContaining({
              type: 'agent_disabled',
              actorName: 'Agent 04 Admin',
              formerAssigneeName: 'Agent 04 Former Agent',
              reason: 'agent_disabled',
            }),
          );
          expect(
            adminDetail.data.events.filter((event) => event.type === 'agent_disabled'),
          ).toHaveLength(1);
        }

        if (expected.subject === 'Agent 04 open') {
          const customerDetailResponse = await app.request(`/api/v1/tickets/${matchingId}`, {
            headers: headers(customerId),
          });
          expect(customerDetailResponse.status).toBe(200);
          const customerDetail = ticketDetailSuccessResponseSchema.parse(
            await customerDetailResponse.json(),
          );
          if (customerDetail.data.viewerRole !== 'customer') {
            throw new Error('Customer detail returned a staff projection');
          }
          expect(customerDetail.data?.ticket).toMatchObject({
            assigneeName: null,
            updatedAt: activityAt.toISOString(),
          });
          expect(customerDetail.data.events).not.toContainEqual(
            expect.objectContaining({ type: 'agent_disabled' }),
          );
        }
      }

      const newTicketResponse = await app.request('/api/v1/tickets', {
        method: 'POST',
        headers: { ...headers(customerId), 'content-type': 'application/json' },
        body: JSON.stringify({
          subject: 'Round Robin remains unchanged after release',
          description: 'The release must preserve the existing Round Robin pointer.',
        }),
      });
      expect(newTicketResponse.status).toBe(201);
      const newTicket = ticketCreateSuccessResponseSchema.parse(
        await newTicketResponse.json(),
      ).data;
      ticketIds.push(newTicket.id);
      ticketIdsByKey.set('round-robin', newTicket.id);
      const newTicketDetailResponse = await app.request(`/api/v1/tickets/${newTicket.id}`, {
        headers: headers(adminId),
      });
      const newTicketDetail = ticketDetailSuccessResponseSchema.parse(
        await newTicketDetailResponse.json(),
      );
      expect(newTicketDetail.data.ticket).toMatchObject({ assigneeId: beforeAgentId });
    });

    it('records disablement after assignments completed while it waited for Round Robin', async () => {
      const timestampAgentId = `agent-04-time-${crypto.randomUUID()}`;
      const nextAgentId = `agent-04-time-next-${crypto.randomUUID()}`;
      await createAgentFixture(timestampAgentId, 'active');
      await createAgentFixture(nextAgentId, 'active');
      const ticketId = await createTicketFixture(
        'assignment-event-order',
        timestampAgentId,
        'open',
      );
      const lockClient = await database.pool.connect();

      try {
        await lockClient.query('BEGIN');
        await lockClient.query(
          `INSERT INTO round_robin_state (id, last_agent_id, updated_at)
           VALUES (1, NULL, $1)
           ON CONFLICT (id) DO NOTHING`,
          [activityAt],
        );
        await lockClient.query('SELECT id FROM round_robin_state WHERE id = 1 FOR UPDATE');

        const disablePromise = app.request(`/api/v1/agents/${timestampAgentId}/disable`, {
          method: 'POST',
          headers: headers(adminId),
        });
        await waitForBlockedStatement(
          'FROM "round_robin_state"',
          'disablement to wait for the Round Robin state lock',
        );
        await new Promise((resolve) => setTimeout(resolve, 25));

        for (const assigneeId of [nextAgentId, timestampAgentId]) {
          const assignment = await app.request(`/api/v1/tickets/${ticketId}/assignee`, {
            method: 'PATCH',
            headers: { ...headers(adminId), 'content-type': 'application/json' },
            body: JSON.stringify({ assigneeId }),
          });
          expect(assignment.status).toBe(200);
        }

        await lockClient.query('COMMIT');
        const disableResponse = await disablePromise;
        expect(disableResponse.status).toBe(200);

        const detail = ticketDetailSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${ticketId}`, { headers: headers(adminId) })
          ).json(),
        );
        const assignmentEvents = detail.data.events.filter((event) => event.type === 'assigned');
        const disableEvent = detail.data.events.find((event) => event.type === 'agent_disabled');
        const lastAssignmentEvent = assignmentEvents.at(-1);
        expect(assignmentEvents).toHaveLength(2);
        if (!disableEvent || !lastAssignmentEvent) {
          throw new Error('Expected assignment and disablement events');
        }
        expect(Date.parse(lastAssignmentEvent.createdAt)).toBeLessThanOrEqual(
          Date.parse(disableEvent.createdAt),
        );
        const disableIndex = detail.data.events.findIndex(({ id }) => id === disableEvent.id);
        const assignmentIndex = detail.data.events.findIndex(
          ({ id }) => id === lastAssignmentEvent.id,
        );
        expect(disableIndex).toBeGreaterThan(assignmentIndex);
      } finally {
        await lockClient.query('ROLLBACK').catch(() => undefined);
        lockClient.release();
        for (const id of [timestampAgentId, nextAgentId]) {
          const fixture = fixtures.find((entry) => entry.id === id);
          if (fixture) fixture.status = 'disabled';
        }
        await database.db
          .update(user)
          .set({ banned: true })
          .where(inArray(user.id, [timestampAgentId, nextAgentId]));
      }
    });

    it('denies disablement to non-Admins and read-only Admins without changing Agent sessions or tickets', async () => {
      const anonymous = await app.request(`/api/v1/agents/${beforeAgentId}/disable`, {
        method: 'POST',
      });
      expect(anonymous.status).toBe(401);

      for (const callerId of [agentId, customerId]) {
        const denied = await app.request(`/api/v1/agents/${beforeAgentId}/disable`, {
          method: 'POST',
          headers: headers(callerId),
        });
        expect(denied.status).toBe(403);
      }

      const invalidId = await app.request(`/api/v1/agents/${'x'.repeat(256)}/disable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      expect(invalidId.status).toBe(400);
      expect((await invalidId.json()).error.code).toBe('VALIDATION_ERROR');

      for (const targetId of [adminId, customerId]) {
        const notAgent = await app.request(`/api/v1/agents/${targetId}/disable`, {
          method: 'POST',
          headers: headers(adminId),
        });
        expect(notAgent.status).toBe(404);
      }

      const protectedTicketId = await createTicketFixture(
        'read-only-disable',
        beforeAgentId,
        'open',
      );
      const agentEmail = fixtures.find((entry) => entry.id === beforeAgentId)?.email;
      if (!agentEmail) throw new Error('Read-only Agent fixture was not found');
      const existingSessionIds = await database.db
        .select({ id: session.id })
        .from(session)
        .where(eq(session.userId, beforeAgentId));
      const agentCookie = await signIn(agentEmail);
      const sessionIdsBefore = await database.db
        .select({ id: session.id })
        .from(session)
        .where(eq(session.userId, beforeAgentId));

      const readOnly = await readOnlyApp.request(`/api/v1/agents/${beforeAgentId}/disable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      expect(readOnly.status).toBe(403);
      expect((await readOnly.json()).error.code).toBe('READ_ONLY_MODE');

      const currentUserResponse = await readOnlyApp.request('/api/v1/me', {
        headers: { Cookie: agentCookie, Origin: webOrigin },
      });
      expect(currentUserResponse.status).toBe(200);
      const sessionIdsAfter = await database.db
        .select({ id: session.id })
        .from(session)
        .where(eq(session.userId, beforeAgentId));
      expect(sessionIdsAfter).toEqual(sessionIdsBefore);
      const protectedTicket = await database.db
        .select({ assigneeId: ticket.assigneeId, status: ticket.status })
        .from(ticket)
        .where(eq(ticket.id, protectedTicketId));
      expect(protectedTicket).toEqual([{ assigneeId: beforeAgentId, status: 'open' }]);
      const sessionIdsCreatedByTest = sessionIdsBefore
        .filter(({ id }) => !existingSessionIds.some((existing) => existing.id === id))
        .map(({ id }) => id);
      if (sessionIdsCreatedByTest.length > 0) {
        await database.db.delete(session).where(inArray(session.id, sessionIdsCreatedByTest));
      }
      await database.db.delete(ticket).where(eq(ticket.id, protectedTicketId));
      ticketIds.splice(ticketIds.indexOf(protectedTicketId), 1);

      const documentResponse = await app.request('/api/v1/openapi.json');
      const document = (await documentResponse.json()) as {
        paths?: Record<
          string,
          Record<string, { operationId?: string; responses?: Record<string, unknown> }>
        >;
      };
      expect(document.paths?.['/api/v1/agents/{agentId}/disable']?.post?.operationId).toBe(
        'disableAgentAccount',
      );
      expect(
        document.paths?.['/api/v1/agents/{agentId}/disable']?.post?.responses?.['400'],
      ).toBeDefined();
    });

    it('rolls back disablement, sessions, assignments, and events when a handoff event fails', async () => {
      const rollbackTicketId = await createTicketFixture('rollback', beforeAgentId, 'open');
      const sessionCookie = await signIn(
        fixtures.find((entry) => entry.id === beforeAgentId)?.email ?? '',
      );
      const triggerBase = `agent04_${suffix.replaceAll('-', '').slice(0, 12)}_rollback`;
      const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      try {
        await database.pool.query(`
          CREATE OR REPLACE FUNCTION ${triggerBase}_reject_event()
          RETURNS trigger
          LANGUAGE plpgsql
          AS $$
          BEGIN
            RAISE EXCEPTION 'agent 04 handoff event gate';
          END;
          $$;
        `);
        await database.pool.query(`
          CREATE TRIGGER ${triggerBase}_reject_event_trigger
          BEFORE INSERT ON ticket_event
          FOR EACH ROW
          WHEN (
            NEW.ticket_id = '${rollbackTicketId}'::uuid
            AND NEW.type = 'agent_disabled'
          )
          EXECUTE FUNCTION ${triggerBase}_reject_event();
        `);

        const failedResponse = await app.request(`/api/v1/agents/${beforeAgentId}/disable`, {
          method: 'POST',
          headers: headers(adminId),
        });
        expect(failedResponse.status).toBe(500);
      } finally {
        await database.pool.query(
          `DROP TRIGGER IF EXISTS ${triggerBase}_reject_event_trigger ON ticket_event`,
        );
        await database.pool.query(`DROP FUNCTION IF EXISTS ${triggerBase}_reject_event()`);
        errorLog.mockRestore();
      }

      const activeIdentity = await app.request('/api/v1/me', {
        headers: { Cookie: sessionCookie, Origin: webOrigin },
      });
      expect(activeIdentity.status).toBe(200);

      const afterRollback = ticketDetailSuccessResponseSchema.parse(
        await (
          await app.request(`/api/v1/tickets/${rollbackTicketId}`, {
            headers: headers(adminId),
          })
        ).json(),
      );
      expect(afterRollback.data.ticket).toMatchObject({
        status: 'open',
        assigneeId: beforeAgentId,
      });
      expect(afterRollback.data.events).not.toContainEqual(
        expect.objectContaining({ type: 'agent_disabled' }),
      );

      const retryResponse = await app.request(`/api/v1/agents/${beforeAgentId}/disable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      expect(retryResponse.status).toBe(200);
      expect(await retryResponse.json()).toMatchObject({
        success: true,
        data: { id: beforeAgentId, status: 'disabled', releasedTicketCount: 2 },
      });
      const roundRobinTicketId = ticketIdsByKey.get('round-robin');
      if (!roundRobinTicketId) throw new Error('Round Robin ticket fixture was not recorded');
      const roundRobinDetail = ticketDetailSuccessResponseSchema.parse(
        await (
          await app.request(`/api/v1/tickets/${roundRobinTicketId}`, {
            headers: headers(adminId),
          })
        ).json(),
      );
      expect(
        roundRobinDetail.data.events.filter((event) => event.type === 'agent_disabled'),
      ).toHaveLength(1);
      const revokedIdentity = await app.request('/api/v1/me', {
        headers: { Cookie: sessionCookie, Origin: webOrigin },
      });
      expect(revokedIdentity.status).toBe(401);
    });

    it('reports zero releases and keeps legacy Disabled assignments available to Admin controls', async () => {
      const zeroAgentId = `agent-04-zero-${suffix}`;
      await createAgentFixture(zeroAgentId, 'active');
      const zeroResponse = await app.request(`/api/v1/agents/${zeroAgentId}/disable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      expect(zeroResponse.status).toBe(200);
      expect(await zeroResponse.json()).toMatchObject({
        success: true,
        data: { id: zeroAgentId, status: 'disabled', releasedTicketCount: 0 },
      });

      const legacyAgentId = `agent-04-legacy-disabled-${suffix}`;
      await createAgentFixture(legacyAgentId, 'disabled');
      const legacyTicketId = await createTicketFixture('legacy', legacyAgentId, 'open');
      const legacyDisable = await app.request(`/api/v1/agents/${legacyAgentId}/disable`, {
        method: 'POST',
        headers: headers(adminId),
      });
      expect(legacyDisable.status).toBe(200);
      expect(await legacyDisable.json()).toMatchObject({
        success: true,
        data: { id: legacyAgentId, status: 'disabled', releasedTicketCount: 0 },
      });

      const legacyDetail = ticketDetailSuccessResponseSchema.parse(
        await (
          await app.request(`/api/v1/tickets/${legacyTicketId}`, {
            headers: headers(adminId),
          })
        ).json(),
      );
      expect(legacyDetail.data.ticket).toMatchObject({ assigneeId: legacyAgentId });

      const handoff = await app.request(`/api/v1/tickets/${legacyTicketId}/assignee`, {
        method: 'PATCH',
        headers: { ...headers(adminId), 'content-type': 'application/json' },
        body: JSON.stringify({ assigneeId: null }),
      });
      expect(handoff.status).toBe(200);
      const unassignedDetail = ticketDetailSuccessResponseSchema.parse(
        await (
          await app.request(`/api/v1/tickets/${legacyTicketId}`, {
            headers: headers(adminId),
          })
        ).json(),
      );
      expect(unassignedDetail.data.ticket).toMatchObject({ assigneeId: null });
    });

    it('releases a manual assignment that acquired the Agent lock before disablement', async () => {
      const manualTicketId = await createTicketFixture('manual-before-disable', null, 'open');
      const lockClass = 42_041;
      const lockObject = Math.floor(Math.random() * 1_000_000_000) + 1;
      const lockClient = await database.pool.connect();
      const triggerBase = `agent04_${suffix.replaceAll('-', '').slice(0, 12)}_manual_before`;

      try {
        await database.pool.query(`
          CREATE OR REPLACE FUNCTION ${triggerBase}_gate()
          RETURNS trigger
          LANGUAGE plpgsql
          AS $$
          BEGIN
            PERFORM pg_advisory_xact_lock(${lockClass}, ${lockObject});
            RETURN NEW;
          END;
          $$;
        `);
        await database.pool.query(`
          CREATE TRIGGER ${triggerBase}_gate_trigger
          BEFORE UPDATE ON ticket
          FOR EACH ROW
          WHEN (
            OLD.id = '${manualTicketId}'::uuid
            AND NEW.assignee_id IS DISTINCT FROM OLD.assignee_id
          )
          EXECUTE FUNCTION ${triggerBase}_gate();
        `);
        await lockClient.query('SELECT pg_advisory_lock($1, $2)', [lockClass, lockObject]);

        const assignmentPromise = app.request(`/api/v1/tickets/${manualTicketId}/assignee`, {
          method: 'PATCH',
          headers: { ...headers(adminId), 'content-type': 'application/json' },
          body: JSON.stringify({ assigneeId: otherAgentId }),
        });
        await waitForAdvisoryGate(
          lockClass,
          lockObject,
          'manual assignment to hold the ticket and Agent locks',
        );

        const disablePromise = app.request(`/api/v1/agents/${otherAgentId}/disable`, {
          method: 'POST',
          headers: headers(adminId),
        });
        await waitForBlockedStatement(
          'for no key update',
          'disablement to wait for manual assignment',
        );

        await lockClient.query('SELECT pg_advisory_unlock($1, $2)', [lockClass, lockObject]);
        const [assignmentResponse, disableResponse] = await Promise.all([
          assignmentPromise,
          disablePromise,
        ]);
        expect(assignmentResponse.status).toBe(200);
        expect(disableResponse.status).toBe(200);
        expect(await disableResponse.json()).toMatchObject({
          success: true,
          data: { id: otherAgentId, status: 'disabled', releasedTicketCount: 2 },
        });

        for (const ticketId of [manualTicketId, ticketIdsByKey.get('other-agent')]) {
          if (!ticketId) throw new Error('Existing Agent ticket fixture was not recorded');
          const detail = ticketDetailSuccessResponseSchema.parse(
            await (
              await app.request(`/api/v1/tickets/${ticketId}`, {
                headers: headers(adminId),
              })
            ).json(),
          );
          const [releasedTicket] = await database.db
            .select({ assigneeId: ticket.assigneeId })
            .from(ticket)
            .where(eq(ticket.id, ticketId));
          expect(releasedTicket?.assigneeId).toBeNull();
          expect(
            detail.data.events.filter((event) => event.type === 'agent_disabled'),
          ).toHaveLength(1);
        }
      } finally {
        await lockClient.query('SELECT pg_advisory_unlock($1, $2)', [lockClass, lockObject]);
        lockClient.release();
        await database.pool.query(`DROP TRIGGER IF EXISTS ${triggerBase}_gate_trigger ON ticket`);
        await database.pool.query(`DROP FUNCTION IF EXISTS ${triggerBase}_gate()`);
      }
    });

    it('rejects a manual assignment waiting on an Agent already being disabled', async () => {
      const afterLockAgentId = `agent-04-after-lock-${suffix}`;
      await createAgentFixture(afterLockAgentId, 'active');
      const waitingTicketId = await createTicketFixture('manual-after-disable-lock', null, 'open');
      const lockClass = 42_042;
      const lockObject = Math.floor(Math.random() * 1_000_000_000) + 1;
      const lockClient = await database.pool.connect();
      const triggerBase = `agent04_${suffix.replaceAll('-', '').slice(0, 12)}_agent_update`;

      try {
        await database.pool.query(`
          CREATE OR REPLACE FUNCTION ${triggerBase}_gate()
          RETURNS trigger
          LANGUAGE plpgsql
          AS $$
          BEGIN
            PERFORM pg_advisory_xact_lock(${lockClass}, ${lockObject});
            RETURN NEW;
          END;
          $$;
        `);
        await database.pool.query(`
          CREATE TRIGGER ${triggerBase}_gate_trigger
          BEFORE UPDATE ON "user"
          FOR EACH ROW
          WHEN (OLD.id = '${afterLockAgentId}' AND NEW.banned = true)
          EXECUTE FUNCTION ${triggerBase}_gate();
        `);
        await lockClient.query('SELECT pg_advisory_lock($1, $2)', [lockClass, lockObject]);

        const disablePromise = app.request(`/api/v1/agents/${afterLockAgentId}/disable`, {
          method: 'POST',
          headers: headers(adminId),
        });
        await waitForAdvisoryGate(lockClass, lockObject, 'disablement to lock the Agent row');

        const assignmentPromise = app.request(`/api/v1/tickets/${waitingTicketId}/assignee`, {
          method: 'PATCH',
          headers: { ...headers(adminId), 'content-type': 'application/json' },
          body: JSON.stringify({ assigneeId: afterLockAgentId }),
        });
        await waitForBlockedStatement('for share', 'manual assignment to wait for disablement');

        await lockClient.query('SELECT pg_advisory_unlock($1, $2)', [lockClass, lockObject]);
        const [disableResponse, assignmentResponse] = await Promise.all([
          disablePromise,
          assignmentPromise,
        ]);
        expect(disableResponse.status).toBe(200);
        expect(assignmentResponse.status).toBe(422);

        const detail = ticketDetailSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${waitingTicketId}`, {
              headers: headers(adminId),
            })
          ).json(),
        );
        const [releasedTicket] = await database.db
          .select({ assigneeId: ticket.assigneeId })
          .from(ticket)
          .where(eq(ticket.id, waitingTicketId));
        expect(releasedTicket?.assigneeId).toBeNull();
        expect(detail.data.events).not.toContainEqual(
          expect.objectContaining({ type: 'agent_disabled' }),
        );
      } finally {
        await lockClient.query('SELECT pg_advisory_unlock($1, $2)', [lockClass, lockObject]);
        lockClient.release();
        await database.pool.query(`DROP TRIGGER IF EXISTS ${triggerBase}_gate_trigger ON "user"`);
        await database.pool.query(`DROP FUNCTION IF EXISTS ${triggerBase}_gate()`);
      }
    });

    it('preserves a Closed ticket whether disablement releases it before or after closure', async () => {
      const closureFirstAgentId = `agent-04-close-first-${suffix}`;
      await createAgentFixture(closureFirstAgentId, 'active');
      const closureFirstTicketId = await createTicketFixture(
        'close-before-disable',
        closureFirstAgentId,
        'resolved',
      );
      const firstLockClass = 42_043;
      const firstLockObject = Math.floor(Math.random() * 1_000_000_000) + 1;
      const firstLockClient = await database.pool.connect();
      const firstTrigger = `agent04_${suffix.replaceAll('-', '').slice(0, 12)}_close_first`;

      try {
        await database.pool.query(`
          CREATE OR REPLACE FUNCTION ${firstTrigger}_gate()
          RETURNS trigger
          LANGUAGE plpgsql
          AS $$
          BEGIN
            PERFORM pg_advisory_xact_lock(${firstLockClass}, ${firstLockObject});
            RETURN NEW;
          END;
          $$;
        `);
        await database.pool.query(`
          CREATE TRIGGER ${firstTrigger}_gate_trigger
          BEFORE UPDATE ON ticket
          FOR EACH ROW
          WHEN (
            OLD.id = '${closureFirstTicketId}'::uuid
            AND OLD.status = 'resolved'
            AND NEW.status = 'closed'
          )
          EXECUTE FUNCTION ${firstTrigger}_gate();
        `);
        await firstLockClient.query('SELECT pg_advisory_lock($1, $2)', [
          firstLockClass,
          firstLockObject,
        ]);

        const closePromise = app.request(`/api/v1/tickets/${closureFirstTicketId}/close`, {
          method: 'POST',
          headers: headers(customerId),
        });
        await waitForAdvisoryGate(
          firstLockClass,
          firstLockObject,
          'Customer closure to lock the Resolved ticket',
        );

        const disablePromise = app.request(`/api/v1/agents/${closureFirstAgentId}/disable`, {
          method: 'POST',
          headers: headers(adminId),
        });
        await waitForBlockedStatement(
          'from "ticket"',
          'disablement to wait for the Customer closure row lock',
        );

        await firstLockClient.query('SELECT pg_advisory_unlock($1, $2)', [
          firstLockClass,
          firstLockObject,
        ]);
        const [closeResponse, disableResponse] = await Promise.all([closePromise, disablePromise]);
        expect(closeResponse.status).toBe(200);
        expect(disableResponse.status).toBe(200);
        expect(await disableResponse.json()).toMatchObject({
          success: true,
          data: { id: closureFirstAgentId, status: 'disabled', releasedTicketCount: 0 },
        });

        const closedDetail = ticketDetailSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${closureFirstTicketId}`, {
              headers: headers(adminId),
            })
          ).json(),
        );
        expect(closedDetail.data.ticket).toMatchObject({
          status: 'closed',
          assigneeId: closureFirstAgentId,
        });
        expect(closedDetail.data.events).not.toContainEqual(
          expect.objectContaining({ type: 'agent_disabled' }),
        );
      } finally {
        await firstLockClient.query('SELECT pg_advisory_unlock($1, $2)', [
          firstLockClass,
          firstLockObject,
        ]);
        firstLockClient.release();
        await database.pool.query(`DROP TRIGGER IF EXISTS ${firstTrigger}_gate_trigger ON ticket`);
        await database.pool.query(`DROP FUNCTION IF EXISTS ${firstTrigger}_gate()`);
      }

      const disableFirstAgentId = `agent-04-disable-first-${suffix}`;
      await createAgentFixture(disableFirstAgentId, 'active');
      const disableFirstTicketId = await createTicketFixture(
        'disable-before-close',
        disableFirstAgentId,
        'resolved',
      );
      const secondLockClass = 42_044;
      const secondLockObject = Math.floor(Math.random() * 1_000_000_000) + 1;
      const secondLockClient = await database.pool.connect();
      const secondTrigger = `agent04_${suffix.replaceAll('-', '').slice(0, 12)}_disable_first`;

      try {
        await database.pool.query(`
          CREATE OR REPLACE FUNCTION ${secondTrigger}_gate()
          RETURNS trigger
          LANGUAGE plpgsql
          AS $$
          BEGIN
            PERFORM pg_advisory_xact_lock(${secondLockClass}, ${secondLockObject});
            RETURN NEW;
          END;
          $$;
        `);
        await database.pool.query(`
          CREATE TRIGGER ${secondTrigger}_gate_trigger
          BEFORE INSERT ON ticket_event
          FOR EACH ROW
          WHEN (
            NEW.ticket_id = '${disableFirstTicketId}'::uuid
            AND NEW.type = 'agent_disabled'
          )
          EXECUTE FUNCTION ${secondTrigger}_gate();
        `);
        await secondLockClient.query('SELECT pg_advisory_lock($1, $2)', [
          secondLockClass,
          secondLockObject,
        ]);

        const disablePromise = app.request(`/api/v1/agents/${disableFirstAgentId}/disable`, {
          method: 'POST',
          headers: headers(adminId),
        });
        await waitForAdvisoryGate(
          secondLockClass,
          secondLockObject,
          'disablement to release the Resolved ticket',
        );

        const closePromise = app.request(`/api/v1/tickets/${disableFirstTicketId}/close`, {
          method: 'POST',
          headers: headers(customerId),
        });
        await waitForBlockedStatement(
          'from "ticket"',
          'Customer closure to wait for the disablement ticket lock',
        );

        await secondLockClient.query('SELECT pg_advisory_unlock($1, $2)', [
          secondLockClass,
          secondLockObject,
        ]);
        const [disableResponse, closeResponse] = await Promise.all([disablePromise, closePromise]);
        expect(disableResponse.status).toBe(200);
        expect(await disableResponse.json()).toMatchObject({
          success: true,
          data: { id: disableFirstAgentId, status: 'disabled', releasedTicketCount: 1 },
        });
        expect(closeResponse.status).toBe(200);

        const disabledAndClosedDetail = ticketDetailSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${disableFirstTicketId}`, {
              headers: headers(adminId),
            })
          ).json(),
        );
        expect(disabledAndClosedDetail.data.ticket).toMatchObject({
          status: 'closed',
          assigneeId: null,
        });
        expect(disabledAndClosedDetail.data.events).toContainEqual(
          expect.objectContaining({
            type: 'agent_disabled',
            actorName: 'Agent 04 Admin',
            formerAssigneeName: `Agent 04 ${disableFirstAgentId}`,
            reason: 'agent_disabled',
          }),
        );

        const customerDetail = ticketDetailSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${disableFirstTicketId}`, {
              headers: headers(customerId),
            })
          ).json(),
        );
        expect(customerDetail.data.viewerRole).toBe('customer');
        expect(customerDetail.data.events).not.toContainEqual(
          expect.objectContaining({ type: 'agent_disabled' }),
        );
      } finally {
        await secondLockClient.query('SELECT pg_advisory_unlock($1, $2)', [
          secondLockClass,
          secondLockObject,
        ]);
        secondLockClient.release();
        await database.pool.query(
          `DROP TRIGGER IF EXISTS ${secondTrigger}_gate_trigger ON ticket_event`,
        );
        await database.pool.query(`DROP FUNCTION IF EXISTS ${secondTrigger}_gate()`);
      }
    });

    it('serializes the last-Agent disablement behind Round Robin creation and leaves later tickets unassigned', async () => {
      const lastAgentId = `agent-04-last-agent-${suffix}`;
      await database.db.update(user).set({ banned: true }).where(eq(user.role, 'agent'));
      await createAgentFixture(lastAgentId, 'active');
      const lockClass = 42_045;
      const lockObject = Math.floor(Math.random() * 1_000_000_000) + 1;
      const lockClient = await database.pool.connect();
      const triggerBase = `agent04_${suffix.replaceAll('-', '').slice(0, 12)}_round_robin`;

      try {
        await database.pool.query(`
          CREATE OR REPLACE FUNCTION ${triggerBase}_gate()
          RETURNS trigger
          LANGUAGE plpgsql
          AS $$
          BEGIN
            PERFORM pg_advisory_xact_lock(${lockClass}, ${lockObject});
            RETURN NEW;
          END;
          $$;
        `);
        await database.pool.query(`
          CREATE TRIGGER ${triggerBase}_gate_trigger
          BEFORE INSERT ON ticket_event
          FOR EACH ROW
          WHEN (
            NEW.actor_user_id = '${customerId}'
            AND NEW.type = 'created'
          )
          EXECUTE FUNCTION ${triggerBase}_gate();
        `);
        await lockClient.query('SELECT pg_advisory_lock($1, $2)', [lockClass, lockObject]);

        const firstSubmissionPromise = app.request('/api/v1/tickets', {
          method: 'POST',
          headers: { ...headers(customerId), 'content-type': 'application/json' },
          body: JSON.stringify({
            subject: 'Ticket started before the final Agent was disabled',
            description: 'The Round Robin transaction should finish before disablement.',
          }),
        });
        await waitForAdvisoryGate(
          lockClass,
          lockObject,
          'new-ticket creation to hold the Round Robin pointer',
        );

        const disablePromise = app.request(`/api/v1/agents/${lastAgentId}/disable`, {
          method: 'POST',
          headers: headers(adminId),
        });
        await waitForBlockedStatement(
          'round_robin_state',
          'disablement to wait for the Round Robin transaction',
        );

        await lockClient.query('SELECT pg_advisory_unlock($1, $2)', [lockClass, lockObject]);
        const [firstSubmissionResponse, disableResponse] = await Promise.all([
          firstSubmissionPromise,
          disablePromise,
        ]);
        expect(firstSubmissionResponse.status).toBe(201);
        const firstSubmission = ticketCreateSuccessResponseSchema.parse(
          await firstSubmissionResponse.json(),
        ).data;
        ticketIds.push(firstSubmission.id);
        ticketIdsByKey.set('last-agent-round-robin', firstSubmission.id);
        expect(disableResponse.status).toBe(200);
        expect(await disableResponse.json()).toMatchObject({
          success: true,
          data: { id: lastAgentId, status: 'disabled', releasedTicketCount: 1 },
        });

        const firstTicketDetail = ticketDetailSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${firstSubmission.id}`, {
              headers: headers(adminId),
            })
          ).json(),
        );
        expect(firstTicketDetail.data.ticket).toMatchObject({
          status: 'open',
          assigneeId: null,
        });
        expect(firstTicketDetail.data.events).toContainEqual(
          expect.objectContaining({
            type: 'agent_disabled',
            actorName: 'Agent 04 Admin',
            formerAssigneeName: `Agent 04 ${lastAgentId}`,
            reason: 'agent_disabled',
          }),
        );

        const [pointerAfterDisable] = await database.db
          .select({ lastAgentId: roundRobinState.lastAgentId })
          .from(roundRobinState)
          .where(eq(roundRobinState.id, 1));
        expect(pointerAfterDisable?.lastAgentId).toBe(lastAgentId);

        const finalSubmissionResponse = await app.request('/api/v1/tickets', {
          method: 'POST',
          headers: { ...headers(customerId), 'content-type': 'application/json' },
          body: JSON.stringify({
            subject: 'Ticket submitted after the last Agent was disabled',
            description: 'Customer submissions remain available with no Active Agents.',
          }),
        });
        expect(finalSubmissionResponse.status).toBe(201);
        const finalSubmission = ticketCreateSuccessResponseSchema.parse(
          await finalSubmissionResponse.json(),
        ).data;
        ticketIds.push(finalSubmission.id);
        const finalTicketDetail = ticketDetailSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${finalSubmission.id}`, {
              headers: headers(adminId),
            })
          ).json(),
        );
        expect(finalTicketDetail.data.ticket).toMatchObject({
          status: 'open',
          assigneeId: null,
        });

        const [pointerAfterUnassignedSubmission] = await database.db
          .select({ lastAgentId: roundRobinState.lastAgentId })
          .from(roundRobinState)
          .where(eq(roundRobinState.id, 1));
        expect(pointerAfterUnassignedSubmission?.lastAgentId).toBe(lastAgentId);
      } finally {
        await lockClient.query('SELECT pg_advisory_unlock($1, $2)', [lockClass, lockObject]);
        lockClient.release();
        await database.pool.query(
          `DROP TRIGGER IF EXISTS ${triggerBase}_gate_trigger ON ticket_event`,
        );
        await database.pool.query(`DROP FUNCTION IF EXISTS ${triggerBase}_gate()`);
      }
    });
  });
}
