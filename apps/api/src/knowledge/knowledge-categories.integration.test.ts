import {
  apiErrorResponseSchema,
  type CurrentUser,
  knowledgeCategoryListSuccessResponseSchema,
  knowledgeCategorySuccessResponseSchema,
} from '@repo/contracts';
import { createDbClient, knowledgeCategory, user, userAccountStatus } from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { purgeOversizedKnowledgeTestCategories } from '../testing/purge-oversized-knowledge-test-categories.js';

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
const webOrigin = 'http://localhost:3410';

if (!testDatabaseUrl) {
  describe.skip('knowledge category integration', () => {});
} else {
  describe('knowledge category integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const customerId = `kb-03-customer-${suffix}`;
    const agentId = `kb-03-agent-${suffix}`;
    const adminId = `kb-03-admin-${suffix}`;
    const fixtures: CurrentUser[] = [
      {
        id: customerId,
        name: 'KB 03 Customer',
        email: `kb-03-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: agentId,
        name: 'KB 03 Agent',
        email: `kb-03-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: adminId,
        name: 'KB 03 Admin',
        email: `kb-03-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
    ];
    const createdCategoryIds: string[] = [];

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-kb-03-user');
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
      if (record?.status !== 'active') return null;
      return record as CurrentUser;
    };

    const app = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      {
        database: database.db,
        businessWritesAllowed: true,
      },
    );
    const readOnlyApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      {
        database: database.db,
        businessWritesAllowed: false,
      },
    );

    beforeAll(async () => {
      await purgeOversizedKnowledgeTestCategories(database.db);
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
      if (createdCategoryIds.length > 0) {
        await database.db
          .delete(knowledgeCategory)
          .where(inArray(knowledgeCategory.id, createdCategoryIds));
      }
      await database.db.delete(user).where(
        inArray(
          user.id,
          fixtures.map((fixture) => fixture.id),
        ),
      );
    });

    async function parseSuccess<T>(response: Response, schema: { parse: (value: unknown) => T }) {
      expect(response.status).toBeGreaterThanOrEqual(200);
      expect(response.status).toBeLessThan(300);
      const json = await response.json();
      return schema.parse(json);
    }

    it('allows staff reads and admin CRUD while denying customer and agent mutations', async () => {
      const customerList = await app.request('/api/v1/knowledge/categories', {
        headers: { 'x-kb-03-user': customerId },
      });
      expect(customerList.status).toBe(403);
      apiErrorResponseSchema.parse(await customerList.json());

      const createDenied = await app.request('/api/v1/knowledge/categories', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-03-user': agentId,
        },
        body: JSON.stringify({ name: `Agent-X-${suffix.slice(0, 8)}` }),
      });
      expect(createDenied.status).toBe(403);

      const created = await app.request('/api/v1/knowledge/categories', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-03-user': adminId,
        },
        body: JSON.stringify({ name: `Pay-${suffix.slice(0, 8)}` }),
      });
      expect(created.status).toBe(201);
      const createdBody = await parseSuccess(created, knowledgeCategorySuccessResponseSchema);
      createdCategoryIds.push(createdBody.data.id);
      expect(createdBody.data.referenceCount).toBe(0);

      const agentList = await app.request('/api/v1/knowledge/categories', {
        headers: { 'x-kb-03-user': agentId },
      });
      const agentListBody = await parseSuccess(
        agentList,
        knowledgeCategoryListSuccessResponseSchema,
      );
      expect(agentListBody.data.items.some((item) => item.id === createdBody.data.id)).toBe(true);

      const renamed = await app.request(`/api/v1/knowledge/categories/${createdBody.data.id}`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          'x-kb-03-user': adminId,
        },
        body: JSON.stringify({ name: `PayM-${suffix.slice(0, 7)}` }),
      });
      const renamedBody = await parseSuccess(renamed, knowledgeCategorySuccessResponseSchema);
      expect(renamedBody.data.name).toBe(`PayM-${suffix.slice(0, 7)}`);

      const deleted = await app.request(`/api/v1/knowledge/categories/${createdBody.data.id}`, {
        method: 'DELETE',
        headers: { 'x-kb-03-user': adminId },
      });
      expect(deleted.status).toBe(200);
      createdCategoryIds.pop();
    });

    it('blocks admin mutations in read-only demo mode', async () => {
      const response = await readOnlyApp.request('/api/v1/knowledge/categories', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-03-user': adminId,
        },
        body: JSON.stringify({ name: `Read only ${suffix}` }),
      });
      expect(response.status).toBe(403);
      const body = apiErrorResponseSchema.parse(await response.json());
      expect(body.error.code).toBe('READ_ONLY_MODE');
    });
  });
}
