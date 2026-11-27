import {
  apiErrorResponseSchema,
  type CurrentUser,
  knowledgeArticleDetailSuccessResponseSchema,
  knowledgeArticleManagementListSuccessResponseSchema,
  knowledgeArticleManagementSuccessResponseSchema,
  knowledgeArticleStaffListSuccessResponseSchema,
  knowledgeCategorySuccessResponseSchema,
} from '@repo/contracts';
import {
  createDbClient,
  knowledgeArticle,
  knowledgeCategory,
  user,
  userAccountStatus,
} from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { purgeDemoKnowledgeFixtures } from '../demo/purge-demo-knowledge-fixtures.js';
import {
  createTestEmbeddingActivation,
  deleteTestEmbeddingActivation,
  type TestEmbeddingActivation,
} from '../testing/embedding-activation-fixture.js';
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
    let activation: TestEmbeddingActivation;

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-kb-04-user');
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
    const failingEnqueueApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      {
        database: database.db,
        businessWritesAllowed: true,
        knowledgeIndexQueue: {
          add: async () => {
            throw new Error('Simulated knowledge index enqueue failure');
          },
        },
      },
    );

    beforeAll(async () => {
      await purgeOversizedKnowledgeTestCategories(database.db);
      await purgeDemoKnowledgeFixtures(database.db);
      activation = await createTestEmbeddingActivation(database.db, {
        label: `kb04-${suffix.slice(0, 8)}`,
      });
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
      if (activation) await deleteTestEmbeddingActivation(database.db, activation);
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
        knowledgeArticleStaffListSuccessResponseSchema,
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
      expect(createdBody.data.published).toBeNull();
      expect(createdBody.data.indexing).toEqual({ status: 'not_applicable' });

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

    it('publishes internal knowledge, then Agent reads published content while drafts stay private', async () => {
      const categoryId = await createCategory();
      const created = await app.request('/api/v1/knowledge/articles', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-04-user': adminId,
        },
        body: JSON.stringify({
          title: 'Refund timeline',
          body: '# Policy\nSeven business days',
          categoryId,
          visibility: 'internal',
        }),
      });
      const createdBody = await parseSuccess(
        created,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      createdArticleIds.push(createdBody.data.id);

      const published = await app.request(
        `/api/v1/knowledge/articles/${createdBody.data.id}/publish`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-kb-04-user': adminId,
          },
          body: JSON.stringify({ expectedEditVersion: 1 }),
        },
      );
      const publishedBody = await parseSuccess(
        published,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      expect(publishedBody.data.publicationState).toBe('published');
      expect(publishedBody.data.published?.title).toBe('Refund timeline');
      expect(publishedBody.data.indexing).toEqual({ status: 'not_applicable' });
      expect(publishedBody.data.editVersion).toBe(2);

      const adminReading = await app.request(
        `/api/v1/knowledge/articles/${createdBody.data.id}?presentation=reading`,
        {
          headers: { 'x-kb-04-user': adminId },
        },
      );
      const adminReadingBody = await parseSuccess(
        adminReading,
        knowledgeArticleDetailSuccessResponseSchema,
      );
      expect(adminReadingBody.data).toMatchObject({
        publicationState: 'published',
        published: { title: 'Refund timeline' },
      });
      expect('draft' in adminReadingBody.data).toBe(false);

      const agentList = await app.request('/api/v1/knowledge/articles', {
        headers: { 'x-kb-04-user': agentId },
      });
      const agentListBody = await parseSuccess(
        agentList,
        knowledgeArticleStaffListSuccessResponseSchema,
      );
      expect(agentListBody.data.items).toHaveLength(1);
      expect(agentListBody.data.pagination.totalItems).toBe(1);

      const agentDetail = await app.request(`/api/v1/knowledge/articles/${createdBody.data.id}`, {
        headers: { 'x-kb-04-user': agentId },
      });
      const agentDetailBody = await parseSuccess(
        agentDetail,
        knowledgeArticleDetailSuccessResponseSchema,
      );
      expect(agentDetailBody.data).toMatchObject({
        publicationState: 'published',
        published: { title: 'Refund timeline', body: '# Policy\nSeven business days' },
      });
      expect('draft' in agentDetailBody.data).toBe(false);

      const workingEdit = await app.request(
        `/api/v1/knowledge/articles/${createdBody.data.id}/draft`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            'x-kb-04-user': adminId,
          },
          body: JSON.stringify({
            title: 'Refund timeline (draft edit)',
            body: '# Policy\nTen business days',
            categoryId,
            visibility: 'internal',
            expectedEditVersion: publishedBody.data.editVersion,
          }),
        },
      );
      const workingEditBody = await parseSuccess(
        workingEdit,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      expect(workingEditBody.data.draft.title).toBe('Refund timeline (draft edit)');
      expect(workingEditBody.data.published?.title).toBe('Refund timeline');

      const agentDetailAfterEdit = await app.request(
        `/api/v1/knowledge/articles/${createdBody.data.id}`,
        { headers: { 'x-kb-04-user': agentId } },
      );
      const agentAfterEditBody = await parseSuccess(
        agentDetailAfterEdit,
        knowledgeArticleDetailSuccessResponseSchema,
      );
      expect(agentAfterEditBody.data.published?.title).toBe('Refund timeline');
    });

    it('marks public publication enqueue failures without undoing publish, and rejects stale publish conflicts', async () => {
      const categoryId = await createCategory();
      const created = await app.request('/api/v1/knowledge/articles', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-04-user': adminId,
        },
        body: JSON.stringify({
          title: 'OAuth scopes',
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

      const rejected = await failingEnqueueApp.request(
        `/api/v1/knowledge/articles/${createdBody.data.id}/publish`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-kb-04-user': adminId,
          },
          body: JSON.stringify({ expectedEditVersion: 1 }),
        },
      );
      const rejectedBody = await parseSuccess(
        rejected,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      expect(rejectedBody.data.publicationState).toBe('published');
      expect(rejectedBody.data.indexing).toEqual({
        status: 'failed',
        failureReason: 'provider_unavailable',
      });
      const [persistedIndex] = await database.db
        .select({
          indexState: knowledgeArticle.indexState,
          indexFailureReason: knowledgeArticle.indexFailureReason,
        })
        .from(knowledgeArticle)
        .where(eq(knowledgeArticle.id, createdBody.data.id))
        .limit(1);
      expect(persistedIndex).toEqual({
        indexState: 'failed',
        indexFailureReason: 'provider_unavailable',
      });

      await app.request(`/api/v1/knowledge/articles/${createdBody.data.id}/draft`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          'x-kb-04-user': adminId,
        },
        body: JSON.stringify({
          title: 'OAuth scopes',
          body: 'Body',
          categoryId,
          visibility: 'internal',
          expectedEditVersion: 1,
        }),
      });

      const stalePublish = await app.request(
        `/api/v1/knowledge/articles/${createdBody.data.id}/publish`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-kb-04-user': adminId,
          },
          body: JSON.stringify({ expectedEditVersion: 1 }),
        },
      );
      expect(stalePublish.status).toBe(409);
    });
  });
}
