import {
  agentAccountCreateSuccessResponseSchema,
  apiErrorResponseSchema,
  type CurrentUser,
  ticketDetailSuccessResponseSchema,
} from '@repo/contracts';
import {
  account,
  createDbClient,
  roundRobinState,
  ticket,
  user,
  userAccountStatus,
} from '@repo/db';
import { and, eq, inArray, ne } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createCurrentUserResolver } from '../auth/identity.js';
import { createAuth } from '../auth/index.js';
import { readIsolatedTestDatabaseUrl } from '../testing/isolated-test-env.js';
import { userDatabaseFixture } from '../testing/user-database-fixture.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const webOrigin = 'http://localhost:3410';
const adminPassword = 'agent-02-admin-password';
const authConfig = {
  BETTER_AUTH_SECRET: 'agent-02-test-secret-with-at-least-32-characters',
  BETTER_AUTH_URL: 'http://localhost:4410',
  WEB_ORIGIN: webOrigin,
  rateLimit: { enabled: false },
};

if (!testDatabaseUrl) {
  describe.skip('Agent account creation HTTP integration', () => {});
} else {
  describe('Agent account creation HTTP integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const adminId = `agent-02-admin-${suffix}`;
    const agentId = `agent-02-agent-${suffix}`;
    const disabledAgentId = `agent-02-disabled-${suffix}`;
    const customerId = `agent-02-customer-${suffix}`;
    const fixtures: CurrentUser[] = [
      {
        id: adminId,
        name: 'Agent 02 Admin',
        email: `agent-02-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
      {
        id: agentId,
        name: 'Agent 02 Active Agent',
        email: `Agent-02-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: disabledAgentId,
        name: 'Agent 02 Disabled Agent',
        email: `agent-02-disabled-${suffix}@example.test`,
        role: 'agent',
        status: 'disabled',
      },
      {
        id: customerId,
        name: 'Agent 02 Customer',
        email: `agent-02-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
    ];
    const auth = createAuth(database.db, authConfig);
    const authenticatedResolver = createCurrentUserResolver(auth, database.db);
    const resolveCurrentUser = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-agent-02-user');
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
    const ticketIds: string[] = [];
    const createdAgentIds: string[] = [];
    const temporarilyDisabledAgentIds: string[] = [];
    let adminCookie = '';
    let roundRobinBeforeAll:
      | { id: number; lastAgentId: string | null; updatedAt: Date }
      | undefined;

    function adminHeaders() {
      return { 'x-agent-02-user': adminId, Cookie: adminCookie };
    }

    function createAgentRequest(
      email: string,
      name = '  A new Agent  ',
      password = 'initial-agent-password',
    ) {
      return {
        method: 'POST',
        headers: { ...adminHeaders(), 'content-type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      };
    }

    async function createTicketFixture() {
      const [created] = await database.db
        .insert(ticket)
        .values({
          customerId,
          subject: 'Agent 02 assignment integration fixture',
          status: 'open',
          category: 'other',
          priority: 'medium',
        })
        .returning({ id: ticket.id });
      if (!created) throw new Error('Agent 02 ticket fixture was not created');
      ticketIds.push(created.id);
      return created.id;
    }

    beforeAll(async () => {
      [roundRobinBeforeAll] = await database.db
        .select()
        .from(roundRobinState)
        .where(eq(roundRobinState.id, 1));
      await database.db.insert(user).values(
        fixtures.map((fixture) => ({
          ...userDatabaseFixture(fixture),
          emailVerified: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      );
      const authContext = await auth.$context;
      await database.db.insert(account).values({
        id: crypto.randomUUID(),
        accountId: adminId,
        providerId: 'credential',
        userId: adminId,
        password: await authContext.password.hash(adminPassword),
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
    });

    afterAll(async () => {
      if (temporarilyDisabledAgentIds.length > 0) {
        await database.db
          .update(user)
          .set({ banned: false })
          .where(inArray(user.id, temporarilyDisabledAgentIds));
      }
      if (ticketIds.length > 0) {
        await database.db.delete(ticket).where(inArray(ticket.id, ticketIds));
      }
      await database.db.delete(user).where(
        inArray(
          user.id,
          fixtures.map(({ id }) => id),
        ),
      );
      if (createdAgentIds.length > 0) {
        await database.db.delete(user).where(inArray(user.id, createdAgentIds));
      }
      if (roundRobinBeforeAll) {
        await database.db
          .update(roundRobinState)
          .set({
            lastAgentId: roundRobinBeforeAll.lastAgentId,
            updatedAt: roundRobinBeforeAll.updatedAt,
          })
          .where(eq(roundRobinState.id, roundRobinBeforeAll.id));
      } else {
        await database.db.delete(roundRobinState).where(eq(roundRobinState.id, 1));
      }
      await database.pool.end();
    });

    it('requires an active Admin in full-business mode for creation', async () => {
      const body = JSON.stringify({
        name: 'Denied Agent',
        email: `agent-02-denied-${suffix}@example.test`,
        password: 'initial-agent-password',
      });
      const anonymous = await app.request('/api/v1/agents', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
      });
      expect(anonymous.status).toBe(401);

      for (const id of [agentId, customerId]) {
        const denied = await app.request('/api/v1/agents', {
          method: 'POST',
          headers: { 'x-agent-02-user': id, 'content-type': 'application/json' },
          body,
        });
        expect(denied.status).toBe(403);
      }

      const disabled = await app.request('/api/v1/agents', {
        method: 'POST',
        headers: { 'x-agent-02-user': disabledAgentId, 'content-type': 'application/json' },
        body,
      });
      expect(disabled.status).toBe(401);

      const readOnly = await readOnlyApp.request('/api/v1/agents', {
        method: 'POST',
        headers: { ...adminHeaders(), 'content-type': 'application/json' },
        body,
      });
      expect(readOnly.status).toBe(403);
      expect((await readOnly.json()).error.code).toBe('READ_ONLY_MODE');
    });

    it('validates the name, email, and initial password through the shared contract', async () => {
      const response = await app.request('/api/v1/agents', {
        ...createAgentRequest(`agent-02-invalid-${suffix}@example.test`, '  ', 'short'),
      });
      const body = apiErrorResponseSchema.parse(await response.json());

      expect(response.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.issues?.map((issue) => issue.path)).toEqual(
        expect.arrayContaining([['name'], ['password']]),
      );
    });

    it('rejects an email owned by another role or status without creating credentials', async () => {
      for (const fixture of fixtures) {
        if (!fixture) throw new Error('Duplicate email fixture was missing');
        const before = await database.db
          .select({ id: account.id })
          .from(account)
          .where(eq(account.userId, fixture.id));
        const response = await app.request(
          '/api/v1/agents',
          createAgentRequest(fixture.email.toUpperCase()),
        );
        const body = apiErrorResponseSchema.parse(await response.json());
        const after = await database.db
          .select({ id: account.id })
          .from(account)
          .where(eq(account.userId, fixture.id));
        const sameEmailUsers = await database.db
          .select({ id: user.id })
          .from(user)
          .where(eq(user.email, fixture.email));

        expect(response.status).toBe(409);
        expect(body.error.code).toBe('CONFLICT');
        expect(body.error.message).toMatch(/email/i);
        expect(after).toHaveLength(before.length);
        expect(sameEmailUsers.map(({ id }) => id)).toEqual([fixture.id]);
      }
    });

    it('creates exactly one credential when concurrent requests claim the same email', async () => {
      const email = `agent-02-race-${suffix}@example.test`;
      const responses = await Promise.all([
        app.request('/api/v1/agents', createAgentRequest(email, 'Race Agent One')),
        app.request('/api/v1/agents', createAgentRequest(email, 'Race Agent Two')),
      ]);
      const statuses = responses.map((response) => response.status).sort();
      const parsedBodies = await Promise.all(
        responses.map(async (response) =>
          response.status === 201
            ? agentAccountCreateSuccessResponseSchema.parse(await response.json())
            : apiErrorResponseSchema.parse(await response.json()),
        ),
      );
      const createdRows = await database.db
        .select({ count: user.id })
        .from(user)
        .where(eq(user.email, email));
      const userId = parsedBodies.find(
        (body): body is ReturnType<typeof agentAccountCreateSuccessResponseSchema.parse> =>
          body.success,
      )?.data.id;
      if (userId) createdAgentIds.push(userId);
      const credentials = userId
        ? await database.db
            .select({ id: account.id })
            .from(account)
            .where(eq(account.userId, userId))
        : [];

      expect(statuses).toEqual([201, 409]);
      expect(createdRows).toHaveLength(1);
      expect(credentials).toHaveLength(1);
    });

    it('rolls back the Agent when Better Auth cannot create its credential account', async () => {
      const email = `agent-02-credential-failure-${suffix}@example.test`;
      const triggerName = `agent_02_fail_credential_${suffix.replaceAll('-', '')}`;
      const functionName = `agent_02_raise_credential_${suffix.replaceAll('-', '')}`;
      await database.pool.query(`
        CREATE FUNCTION ${functionName}() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF EXISTS (SELECT 1 FROM "user" WHERE id = NEW.user_id AND email = '${email}') THEN
            RAISE EXCEPTION 'Agent credential fixture failure';
          END IF;
          RETURN NEW;
        END $$;
        CREATE TRIGGER ${triggerName} BEFORE INSERT ON account
        FOR EACH ROW EXECUTE FUNCTION ${functionName}();
      `);

      try {
        const response = await app.request(
          '/api/v1/agents',
          createAgentRequest(email, 'Credential Failure Agent'),
        );
        const [createdUsers] = await database.db
          .select({ id: user.id })
          .from(user)
          .where(eq(user.email, email));
        const credentialRows = await database.db
          .select({ id: account.id })
          .from(account)
          .innerJoin(user, eq(account.userId, user.id))
          .where(eq(user.email, email));

        expect(response.status).toBe(500);
        expect(createdUsers).toBeUndefined();
        expect(credentialRows).toHaveLength(0);
      } finally {
        await database.pool.query(`DROP TRIGGER IF EXISTS ${triggerName} ON account`);
        await database.pool.query(`DROP FUNCTION IF EXISTS ${functionName}()`);
      }
    });

    it('creates an Active Agent who can sign in and receive manual and Round Robin assignments', async () => {
      const email = `agent-02-created-${suffix}@example.test`;
      const password = 'initial-agent-password';
      const response = await app.request(
        '/api/v1/agents',
        createAgentRequest(email, '  New Agent  ', password),
      );
      const body = agentAccountCreateSuccessResponseSchema.parse(await response.json());
      createdAgentIds.push(body.data.id);

      expect(response.status).toBe(201);
      expect(Object.keys(body.data).sort()).toEqual(['email', 'id', 'name', 'status']);
      expect(body.data).toMatchObject({
        name: 'New Agent',
        email,
        status: 'active',
      });

      const list = await app.request('/api/v1/agents', {
        headers: adminHeaders(),
      });
      const listed = (await list.json()) as {
        data: { items: Array<Record<string, unknown>> };
      };
      expect(listed.data.items.find((item) => item.id === body.data.id)).toEqual(body.data);
      expect(JSON.stringify(listed)).not.toContain(password);

      const signIn = await app.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Origin: webOrigin },
        body: JSON.stringify({ email, password }),
      });
      const cookies = signIn.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';', 1)[0])
        .join('; ');
      expect(signIn.ok, await signIn.clone().text()).toBe(true);

      const identity = await app.request('/api/v1/me', {
        headers: { Cookie: cookies, Origin: webOrigin },
      });
      expect(identity.status).toBe(200);
      expect(await identity.json()).toMatchObject({
        success: true,
        data: { id: body.data.id, role: 'agent', status: 'active' },
      });

      const manualTicketId = await createTicketFixture();
      const available = await app.request(`/api/v1/tickets/${manualTicketId}/assignees`, {
        headers: adminHeaders(),
      });
      expect(available.status).toBe(200);
      expect(await available.json()).toMatchObject({
        data: { agents: expect.arrayContaining([{ id: body.data.id, name: 'New Agent' }]) },
      });

      const assignment = await app.request(`/api/v1/tickets/${manualTicketId}/assignee`, {
        method: 'PATCH',
        headers: { ...adminHeaders(), 'content-type': 'application/json' },
        body: JSON.stringify({ assigneeId: body.data.id }),
      });
      expect(assignment.status).toBe(200);
      expect(await assignment.json()).toMatchObject({
        data: { assigneeId: body.data.id, assigneeName: 'New Agent' },
      });

      const otherActiveAgents = await database.db
        .select({ id: user.id })
        .from(user)
        .where(
          and(eq(user.role, 'agent'), eq(userAccountStatus, 'active'), ne(user.id, body.data.id)),
        );
      temporarilyDisabledAgentIds.push(...otherActiveAgents.map(({ id }) => id));
      try {
        if (temporarilyDisabledAgentIds.length > 0) {
          await database.db
            .update(user)
            .set({ banned: true })
            .where(inArray(user.id, temporarilyDisabledAgentIds));
        }

        const roundRobinResponse = await app.request('/api/v1/tickets', {
          method: 'POST',
          headers: { 'x-agent-02-user': customerId, 'content-type': 'application/json' },
          body: JSON.stringify({
            subject: 'Newly created Agent receives Round Robin ticket',
            description: 'The normal Customer creation flow should assign this to the Agent.',
          }),
        });
        expect(roundRobinResponse.status).toBe(201);
        const roundRobinBody = (await roundRobinResponse.json()) as {
          data: { id: string };
        };
        ticketIds.push(roundRobinBody.data.id);
        const roundRobinDetail = await app.request(`/api/v1/tickets/${roundRobinBody.data.id}`, {
          headers: adminHeaders(),
        });
        const detail = ticketDetailSuccessResponseSchema.parse(await roundRobinDetail.json());
        expect(detail.data.ticket).toMatchObject({
          assigneeId: body.data.id,
          assigneeName: 'New Agent',
        });
      } finally {
        if (temporarilyDisabledAgentIds.length > 0) {
          await database.db
            .update(user)
            .set({ banned: false })
            .where(inArray(user.id, temporarilyDisabledAgentIds));
          temporarilyDisabledAgentIds.length = 0;
        }
      }
    });

    it('documents creation in OpenAPI', async () => {
      const response = await app.request('/api/v1/openapi.json');
      const document = (await response.json()) as {
        paths: Record<string, { post?: { operationId?: string } }>;
      };

      expect(document.paths['/api/v1/agents']?.post?.operationId).toBe('createAgentAccount');
    });
  });
}
