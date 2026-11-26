import { type CurrentUser, currentUserSchema } from '@repo/contracts';
import { createDbClient, user, userAccountStatus } from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { readIsolatedTestDatabaseUrl } from '../testing/isolated-test-env.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const webOrigin = 'http://localhost:3410';

if (!testDatabaseUrl) {
  describe.skip('Agent account list HTTP integration', () => {});
} else {
  describe('Agent account list HTTP integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const adminId = `agent-01-admin-${suffix}`;
    const agentId = `agent-01-agent-${suffix}`;
    const disabledAgentId = `agent-01-disabled-${suffix}`;
    const customerId = `agent-01-customer-${suffix}`;
    let identityResolutionCount = 0;
    const fixtures: Array<CurrentUser> = [
      {
        id: adminId,
        name: 'Agent 01 Admin',
        email: `agent-01-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
      {
        id: agentId,
        name: 'Mina Xu',
        email: `Mixed.Case-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: disabledAgentId,
        name: 'Disabled Agent',
        email: `disabled-${suffix}@example.test`,
        role: 'agent',
        status: 'disabled',
      },
      {
        id: customerId,
        name: 'Agent 01 Customer',
        email: `agent-01-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
    ];

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      identityResolutionCount += 1;
      const id = request.headers.get('x-agent-01-user');
      if (!id) return null;
      const [record] = await database.db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: userAccountStatus,
        })
        .from(user)
        .where(eq(user.id, id))
        .limit(1);
      return record ? currentUserSchema.parse(record) : null;
    };

    const fullBusinessApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      { database: database.db, businessWritesAllowed: true },
    );
    const readOnlyApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      { database: database.db, businessWritesAllowed: false },
    );

    beforeAll(async () => {
      await database.db.insert(user).values(
        fixtures.map((fixture) => ({
          id: fixture.id,
          name: fixture.name,
          email: fixture.email,
          role: fixture.role,
          banned: fixture.status === 'disabled',
          emailVerified: true,
        })),
      );
    });

    afterAll(async () => {
      await database.db.delete(user).where(
        inArray(
          user.id,
          fixtures.map((fixture) => fixture.id),
        ),
      );
      await database.pool.end();
    });

    it('allows active Admin reads in both modes and denies other roles', async () => {
      const anonymous = await fullBusinessApp.request('/api/v1/agents');
      expect(anonymous.status).toBe(401);
      expect((await readOnlyApp.request('/api/v1/agents')).status).toBe(401);

      for (const id of [agentId, customerId]) {
        const denied = await fullBusinessApp.request('/api/v1/agents', {
          headers: { 'x-agent-01-user': id },
        });
        expect(denied.status).toBe(403);
      }

      const disabledUser = await fullBusinessApp.request('/api/v1/agents', {
        headers: { 'x-agent-01-user': disabledAgentId },
      });
      expect(disabledUser.status).toBe(401);

      const demoAdmin = await readOnlyApp.request('/api/v1/agents', {
        headers: { 'x-agent-01-user': adminId },
      });
      expect(demoAdmin.status).toBe(200);

      for (const id of [agentId, customerId]) {
        const denied = await readOnlyApp.request('/api/v1/agents', {
          headers: { 'x-agent-01-user': id },
        });
        expect(denied.status).toBe(403);
        expect((await denied.json()).error.code).toBe('FORBIDDEN');
      }
    });

    it('resolves the current user once for the collection read and create routes', async () => {
      identityResolutionCount = 0;
      const listResponse = await fullBusinessApp.request('/api/v1/agents', {
        headers: { 'x-agent-01-user': adminId },
      });
      expect(listResponse.status).toBe(200);
      expect(identityResolutionCount).toBe(1);

      identityResolutionCount = 0;
      const createResponse = await fullBusinessApp.request('/api/v1/agents', {
        method: 'POST',
        headers: {
          'x-agent-01-user': adminId,
          'content-type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      expect(createResponse.status).toBe(400);
      expect(identityResolutionCount).toBe(1);
    });

    it('enforces list authorization before validating malformed filters', async () => {
      const query = '/api/v1/agents?status=unknown';
      expect((await fullBusinessApp.request(query)).status).toBe(401);
      for (const id of [agentId, customerId]) {
        const denied = await fullBusinessApp.request(query, {
          headers: { 'x-agent-01-user': id },
        });
        expect(denied.status).toBe(403);
      }
      const demoAdmin = await readOnlyApp.request(query, {
        headers: { 'x-agent-01-user': adminId },
      });
      expect(demoAdmin.status).toBe(400);
    });

    it('keeps every Agent account mutation blocked with the read-only error contract', async () => {
      const requests: Array<[string, RequestInit]> = [
        [
          '/api/v1/agents',
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              name: 'Demo-created Agent',
              email: `demo-created-${suffix}@example.test`,
              password: 'demo-agent-password',
            }),
          },
        ],
        [
          `/api/v1/agents/${agentId}`,
          {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              name: 'Changed Agent',
              email: `changed-${suffix}@example.test`,
            }),
          },
        ],
        [
          `/api/v1/agents/${agentId}/password`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ password: 'replacement-agent-password' }),
          },
        ],
        [`/api/v1/agents/${agentId}/disable`, { method: 'POST' }],
        [`/api/v1/agents/${disabledAgentId}/enable`, { method: 'POST' }],
      ];

      for (const [path, init] of requests) {
        const response = await readOnlyApp.request(path, {
          ...init,
          headers: {
            ...Object.fromEntries(new Headers(init.headers).entries()),
            'x-agent-01-user': adminId,
          },
        });
        expect(response.status, path).toBe(403);
        expect((await response.json()).error.code, path).toBe('READ_ONLY_MODE');
      }

      const unchanged = await database.db
        .select({ id: user.id, name: user.name, role: user.role, status: userAccountStatus })
        .from(user)
        .where(inArray(user.id, [agentId, disabledAgentId]));
      expect(unchanged).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: agentId, name: 'Mina Xu', status: 'active' }),
          expect.objectContaining({
            id: disabledAgentId,
            name: 'Disabled Agent',
            status: 'disabled',
          }),
        ]),
      );
      expect(unchanged).toHaveLength(2);
      const uncreated = await database.db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.email, `demo-created-${suffix}@example.test`));
      expect(uncreated).toHaveLength(0);
    });

    it('returns only Agent identity fields and excludes credentials', async () => {
      for (const app of [fullBusinessApp, readOnlyApp]) {
        const response = await app.request('/api/v1/agents', {
          headers: { 'x-agent-01-user': adminId },
        });
        expect(response.status).toBe(200);

        const body = (await response.json()) as {
          success: boolean;
          data: { items: Array<Record<string, unknown>> };
        };
        expect(body.success).toBe(true);
        expect(body.data.items).toEqual(
          expect.arrayContaining([
            {
              id: agentId,
              name: 'Mina Xu',
              email: `Mixed.Case-${suffix}@example.test`,
              status: 'active',
            },
            {
              id: disabledAgentId,
              name: 'Disabled Agent',
              email: `disabled-${suffix}@example.test`,
              status: 'disabled',
            },
          ]),
        );
        expect(
          body.data.items.every(
            (item) => Object.keys(item).sort().join(',') === 'email,id,name,status',
          ),
        ).toBe(true);
        expect(body.data.items.map((item) => item.id)).not.toContain(adminId);
        expect(body.data.items.map((item) => item.id)).not.toContain(customerId);
      }
    });

    it('combines status and partial name or case-insensitive email search', async () => {
      const requests = [
        { query: `?search=${encodeURIComponent('Mina')}`, expectedId: agentId },
        { query: `?search=${encodeURIComponent(`MIXED.CASE-${suffix}`)}`, expectedId: agentId },
        { query: '?status=disabled', expectedId: disabledAgentId },
        {
          query: `?search=${encodeURIComponent('Mina')}&status=disabled`,
          expectedId: null,
        },
        { query: `?search=${encodeURIComponent('Disabled')}&status=active`, expectedId: null },
      ];

      for (const app of [fullBusinessApp, readOnlyApp]) {
        for (const request of requests) {
          const response = await app.request(`/api/v1/agents${request.query}`, {
            headers: { 'x-agent-01-user': adminId },
          });
          expect(response.status, request.query).toBe(200);
          const body = (await response.json()) as {
            data: { items: Array<{ id: string }> };
          };
          if (request.expectedId) {
            expect(
              body.data.items.map((item) => item.id),
              request.query,
            ).toContain(request.expectedId);
          } else {
            expect(
              body.data.items.map((item) => item.id),
              request.query,
            ).not.toContain(agentId);
            expect(
              body.data.items.map((item) => item.id),
              request.query,
            ).not.toContain(disabledAgentId);
          }
        }
      }
    });

    it('includes the list operation in the generated OpenAPI document', async () => {
      const response = await fullBusinessApp.request('/api/v1/openapi.json');
      expect(response.status).toBe(200);
      const document = (await response.json()) as {
        paths: Record<string, { get?: { operationId?: string } }>;
      };
      expect(document.paths['/api/v1/agents']?.get?.operationId).toBe('listAgentAccounts');
    });
  });
}
