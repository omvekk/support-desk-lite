import {
  apiErrorResponseSchema,
  type CurrentUser,
  knowledgeArticleManagementListSuccessResponseSchema,
  knowledgeArticleManagementSuccessResponseSchema,
  knowledgeCategorySuccessResponseSchema,
} from '@repo/contracts';
import { createDbClient, knowledgeArticle, knowledgeCategory, user } from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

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
  describe.skip('knowledge article draft integration', () => {});
} else {
  describe('knowledge article draft integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const customerId = `kb-04-customer-${suffix}`;
    const agentId = `kb-04-agent-${suffix}`;
    const adminId = `kb-04-admin-${suffix}`;
    const fixtures: CurrentUser[] = [
      {
        id: customerId,
        name: 'KB 04 Customer',
        email: `kb-04-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: agentId,
        name: 'KB 04 Agent',
        email: `kb-04-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: adminId,
        name: 'KB 04 Admin',
        email: `kb-04-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
    ];
    const createdCategoryIds: string[] = [];
    const createdArticleIds: string[] = [];

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-kb-04-user');
      if (!id) return null;
      const [record] = await database.db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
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

    beforeAll(async () => {
      await database.db.insert(user).values(
        fixtures.map((fixture) => ({
          id: fixture.id,
          name: fixture.name,
          email: fixture.email,
          role: fixture.role,
          status: fixture.status,
          emailVerified: true,
        })),
      );
    });

    afterAll(async () => {
      if (createdArticleIds.length > 0) {
        await database.db
          .delete(knowledgeArticle)
          .where(inArray(knowledgeArticle.id, createdArticleIds));
      }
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

    async function createCategory() {
      const created = await app.request('/api/v1/knowledge/categories', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-04-user': adminId,
        },
        body: JSON.stringify({ name: `KB04-${suffix.slice(0, 8)}-${createdCategoryIds.length}` }),
      });
      const body = await parseSuccess(created, knowledgeCategorySuccessResponseSchema);
      createdCategoryIds.push(body.data.id);
      return body.data.id;
    }

    it('creates, lists, reads, updates drafts for Admin and blocks non-admin draft access', async () => {
      const categoryId = await createCategory();

      const customerList = await app.request('/api/v1/knowledge/articles', {
        headers: { 'x-kb-04-user': customerId },
      });
      expect(customerList.status).toBe(403);

      const agentList = await app.request('/api/v1/knowledge/articles', {
        headers: { 'x-kb-04-user': agentId },
      });
      const agentListBody = await parseSuccess(
        agentList,
        knowledgeArticleManagementListSuccessResponseSchema,
      );
      expect(agentListBody.data.items).toHaveLength(0);

      const created = await app.request('/api/v1/knowledge/articles', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-04-user': adminId,
        },
        body: JSON.stringify({
          title: 'CSV export timeout',
          body: '## Steps\n- Split the date range',
          categoryId,
          visibility: 'public',
        }),
      });
      expect(created.status).toBe(201);
      const createdBody = await parseSuccess(
        created,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      createdArticleIds.push(createdBody.data.id);
      expect(createdBody.data.editVersion).toBe(1);

      const agentGet = await app.request(`/api/v1/knowledge/articles/${createdBody.data.id}`, {
        headers: { 'x-kb-04-user': agentId },
      });
      expect(agentGet.status).toBe(403);

      const adminList = await app.request('/api/v1/knowledge/articles', {
        headers: { 'x-kb-04-user': adminId },
      });
      const adminListBody = await parseSuccess(
        adminList,
        knowledgeArticleManagementListSuccessResponseSchema,
      );
      expect(adminListBody.data.items.some((item) => item.id === createdBody.data.id)).toBe(true);

      const saved = await app.request(`/api/v1/knowledge/articles/${createdBody.data.id}/draft`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          'x-kb-04-user': adminId,
        },
        body: JSON.stringify({
          title: 'CSV export timeout (updated)',
          body: '## Steps\n- Split the date range\n- Retry',
          categoryId,
          visibility: 'internal',
          expectedEditVersion: 1,
        }),
      });
      const savedBody = await parseSuccess(saved, knowledgeArticleManagementSuccessResponseSchema);
      expect(savedBody.data.editVersion).toBe(2);
      expect(savedBody.data.draft.visibility).toBe('internal');
    });

    it('rejects stale draft saves with conflict and blocks category delete when referenced', async () => {
      const categoryId = await createCategory();
      const created = await app.request('/api/v1/knowledge/articles', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-04-user': adminId,
        },
        body: JSON.stringify({
          title: 'Webhook retries',
          body: 'Body',
          categoryId,
          visibility: 'public',
        }),
      });
      const createdBody = await parseSuccess(
        created,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      createdArticleIds.push(createdBody.data.id);

      const stale = await app.request(`/api/v1/knowledge/articles/${createdBody.data.id}/draft`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          'x-kb-04-user': adminId,
        },
        body: JSON.stringify({
          title: 'Webhook retries v2',
          body: 'Body v2',
          categoryId,
          visibility: 'public',
          expectedEditVersion: 99,
        }),
      });
      expect(stale.status).toBe(409);
      apiErrorResponseSchema.parse(await stale.json());

      const categories = await app.request('/api/v1/knowledge/categories', {
        headers: { 'x-kb-04-user': adminId },
      });
      const categoriesJson = await categories.json();
      const category = (
        categoriesJson as { data: { items: Array<{ id: string; referenceCount: number }> } }
      ).data.items.find((item) => item.id === categoryId);
      expect(category?.referenceCount).toBeGreaterThanOrEqual(1);

      const deleteBlocked = await app.request(`/api/v1/knowledge/categories/${categoryId}`, {
        method: 'DELETE',
        headers: { 'x-kb-04-user': adminId },
      });
      expect(deleteBlocked.status).toBe(409);
    });
  });
}
