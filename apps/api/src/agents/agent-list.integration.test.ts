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

    it('requires an active Admin in full-business mode for list access', async () => {
      const anonymous = await fullBusinessApp.request('/api/v1/agents');
      expect(anonymous.status).toBe(401);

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
      expect(demoAdmin.status).toBe(403);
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
      expect(demoAdmin.status).toBe(403);
    });

    it('returns only Agent identity fields and excludes credentials', async () => {
      const response = await fullBusinessApp.request('/api/v1/agents', {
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

      for (const request of requests) {
        const response = await fullBusinessApp.request(`/api/v1/agents${request.query}`, {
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
