import {
  type CurrentUser,
  knowledgeArticleManagementListSuccessResponseSchema,
  knowledgeArticleManagementSuccessResponseSchema,
  knowledgeArticleStaffListSuccessResponseSchema,
  knowledgeCategorySuccessResponseSchema,
} from '@repo/contracts';
import {
  createDbClient,
  knowledgeArticle,
  knowledgeCategory,
  knowledgeChunk,
  user,
  userAccountStatus,
} from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import {
  createTestEmbeddingActivation,
  deleteTestEmbeddingActivation,
  type TestEmbeddingActivation,
} from '../testing/embedding-activation-fixture.js';
import {
  readIsolatedTestDatabaseUrl,
  readIsolatedTestRedisUrl,
} from '../testing/isolated-test-env.js';
import { createStaticEmbeddingResolver } from '../testing/knowledge-embedding-resolver.js';
import { purgeOversizedKnowledgeTestCategories } from '../testing/purge-oversized-knowledge-test-categories.js';
import { createDeterministicKnowledgeEmbedder } from './embedding.js';
import { createKnowledgeIndexQueue } from './index-queue.js';
import { createKnowledgeIndexWorker } from './index-worker.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const testRedisUrl = readIsolatedTestRedisUrl(process.env.TEST_REDIS_URL);

if (!testDatabaseUrl || !testRedisUrl) {
  describe.skip('knowledge archive and restore integration', () => {});
} else {
  describe('knowledge archive and restore integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const queue = createKnowledgeIndexQueue(testRedisUrl);
    const suffix = crypto.randomUUID();
    const adminId = `kb-07-admin-${suffix}`;
    const agentId = `kb-07-agent-${suffix}`;
    const createdCategoryIds: string[] = [];
    const createdArticleIds: string[] = [];
    let activation: TestEmbeddingActivation;
    let worker: NonNullable<ReturnType<typeof createKnowledgeIndexWorker>>;

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-kb-07-user');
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
      'http://localhost:3410',
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      {
        database: database.db,
        businessWritesAllowed: true,
        knowledgeIndexQueue: queue,
      },
    );

    async function parseSuccess<T>(response: Response, schema: { parse: (value: unknown) => T }) {
      expect(response.status).toBeGreaterThanOrEqual(200);
      expect(response.status).toBeLessThan(300);
      const json = await response.json();
      return schema.parse(json);
    }

    beforeAll(async () => {
      await purgeOversizedKnowledgeTestCategories(database.db);
      await database.db.insert(user).values([
        {
          id: adminId,
          name: 'KB 07 Admin',
          email: `kb-07-admin-${suffix}@example.test`,
          role: 'admin',
          banned: false,
          emailVerified: true,
        },
        {
          id: agentId,
          name: 'KB 07 Agent',
          email: `kb-07-agent-${suffix}@example.test`,
          role: 'agent',
          banned: false,
          emailVerified: true,
        },
      ]);
      activation = await createTestEmbeddingActivation(database.db, {
        label: `kb07-${suffix.slice(0, 8)}`,
      });
      const startedWorker = createKnowledgeIndexWorker({
        database: database.db,
        redisUrl: testRedisUrl,
        businessWritesAllowed: true,
        resolveEmbedding: createStaticEmbeddingResolver(createDeterministicKnowledgeEmbedder()),
        workerOptions: { lockDuration: 1000, stalledInterval: 500 },
      });
      if (!startedWorker) throw new Error('Worker failed to start');
      worker = startedWorker;
      await worker.waitUntilReady();
    });

    afterAll(async () => {
      await worker?.close();
      await queue.close();
      if (createdArticleIds.length > 0) {
        await database.db
          .delete(knowledgeChunk)
          .where(inArray(knowledgeChunk.articleId, createdArticleIds));
        await database.db
          .delete(knowledgeArticle)
          .where(inArray(knowledgeArticle.id, createdArticleIds));
      }
      if (createdCategoryIds.length > 0) {
        await database.db
          .delete(knowledgeCategory)
          .where(inArray(knowledgeCategory.id, createdCategoryIds));
      }
      await database.db.delete(user).where(inArray(user.id, [adminId, agentId]));
      if (activation) await deleteTestEmbeddingActivation(database.db, activation);
      await database.pool.end();
    });

    async function createCategory() {
      const response = await app.request('/api/v1/knowledge/categories', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-07-user': adminId,
        },
        body: JSON.stringify({ name: `KB07-${suffix.slice(0, 8)}-${createdCategoryIds.length}` }),
      });
      const body = await parseSuccess(response, knowledgeCategorySuccessResponseSchema);
      createdCategoryIds.push(body.data.id);
      return body.data.id;
    }

    async function createAndPublishPublic(uniqueToken: string) {
      const categoryId = await createCategory();
      const created = await app.request('/api/v1/knowledge/articles', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-07-user': adminId,
        },
        body: JSON.stringify({
          title: `Archive path ${uniqueToken}`,
          body: `# Token\n\nFindme-${uniqueToken}`,
          categoryId,
          visibility: 'public',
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
            'x-kb-07-user': adminId,
          },
          body: JSON.stringify({ expectedEditVersion: createdBody.data.editVersion }),
        },
      );
      const publishedBody = await parseSuccess(
        published,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      return { articleId: publishedBody.data.id, editVersion: publishedBody.data.editVersion };
    }

    async function waitForIndexState(articleId: string, status: string) {
      const deadline = Date.now() + 20_000;
      while (Date.now() < deadline) {
        const detail = await app.request(`/api/v1/knowledge/articles/${articleId}`, {
          headers: { 'x-kb-07-user': adminId },
        });
        const body = await parseSuccess(detail, knowledgeArticleManagementSuccessResponseSchema);
        if (body.data.indexing.status === status) return body.data;
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      throw new Error(`Timed out waiting for index status ${status}`);
    }

    it('archives indexed Public content immediately, blocks staff access, restores as Draft, and republishes', async () => {
      const token = suffix.slice(0, 8);
      const { articleId, editVersion } = await createAndPublishPublic(token);
      await waitForIndexState(articleId, 'available');

      const chunksBefore = await database.db
        .select({ id: knowledgeChunk.id })
        .from(knowledgeChunk)
        .where(eq(knowledgeChunk.articleId, articleId));
      expect(chunksBefore.length).toBeGreaterThan(0);

      const archived = await app.request(`/api/v1/knowledge/articles/${articleId}/archive`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-07-user': adminId,
        },
        body: JSON.stringify({ expectedEditVersion: editVersion }),
      });
      const archivedBody = await parseSuccess(
        archived,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      expect(archivedBody.data.publicationState).toBe('archived');

      const chunksAfterArchive = await database.db
        .select({ id: knowledgeChunk.id })
        .from(knowledgeChunk)
        .where(eq(knowledgeChunk.articleId, articleId));
      expect(chunksAfterArchive).toHaveLength(0);

      const agentGet = await app.request(`/api/v1/knowledge/articles/${articleId}`, {
        headers: { 'x-kb-07-user': agentId },
      });
      expect(agentGet.status).toBe(403);

      const agentSearch = await app.request(
        `/api/v1/knowledge/articles?search=${encodeURIComponent(`Findme-${token}`)}`,
        { headers: { 'x-kb-07-user': agentId } },
      );
      const agentSearchBody = await parseSuccess(
        agentSearch,
        knowledgeArticleStaffListSuccessResponseSchema,
      );
      expect(agentSearchBody.data.items).toHaveLength(0);

      const adminArchivedList = await app.request(
        '/api/v1/knowledge/articles?publicationState=archived',
        { headers: { 'x-kb-07-user': adminId } },
      );
      const adminArchivedBody = await parseSuccess(
        adminArchivedList,
        knowledgeArticleManagementListSuccessResponseSchema,
      );
      expect(adminArchivedBody.data.items.some((item) => item.id === articleId)).toBe(true);

      const adminRead = await app.request(`/api/v1/knowledge/articles/${articleId}`, {
        headers: { 'x-kb-07-user': adminId },
      });
      const adminReadBody = await parseSuccess(
        adminRead,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      expect(adminReadBody.data.publicationState).toBe('archived');

      const staleRestore = await app.request(`/api/v1/knowledge/articles/${articleId}/restore`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-07-user': adminId,
        },
        body: JSON.stringify({ expectedEditVersion: archivedBody.data.editVersion + 1 }),
      });
      expect(staleRestore.status).toBe(409);

      const restored = await app.request(`/api/v1/knowledge/articles/${articleId}/restore`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-07-user': adminId,
        },
        body: JSON.stringify({ expectedEditVersion: archivedBody.data.editVersion }),
      });
      const restoredBody = await parseSuccess(
        restored,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      expect(restoredBody.data.publicationState).toBe('draft');
      expect(restoredBody.data.indexing).toEqual({ status: 'not_applicable' });

      const republished = await app.request(`/api/v1/knowledge/articles/${articleId}/publish`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-07-user': adminId,
        },
        body: JSON.stringify({ expectedEditVersion: restoredBody.data.editVersion }),
      });
      const republishedBody = await parseSuccess(
        republished,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      expect(republishedBody.data.publicationState).toBe('published');
      expect(republishedBody.data.indexing.status).toBe('pending');

      await waitForIndexState(articleId, 'available');
      const chunksAfterRepublish = await database.db
        .select({ id: knowledgeChunk.id })
        .from(knowledgeChunk)
        .where(eq(knowledgeChunk.articleId, articleId));
      expect(chunksAfterRepublish.length).toBeGreaterThan(0);
    });

    it('keeps obsolete in-flight index jobs from restoring archived content', async () => {
      const token = `obsolete-${suffix.slice(0, 6)}`;
      const categoryId = await createCategory();
      const created = await app.request('/api/v1/knowledge/articles', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-07-user': adminId,
        },
        body: JSON.stringify({
          title: 'Obsolete index guard',
          body: `# Guard\n\n${token}`,
          categoryId,
          visibility: 'public',
        }),
      });
      const createdBody = await parseSuccess(
        created,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      createdArticleIds.push(createdBody.data.id);

      await worker.close();

      const published = await app.request(
        `/api/v1/knowledge/articles/${createdBody.data.id}/publish`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-kb-07-user': adminId,
          },
          body: JSON.stringify({ expectedEditVersion: createdBody.data.editVersion }),
        },
      );
      const publishedBody = await parseSuccess(
        published,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      expect(publishedBody.data.indexing.status).toBe('pending');

      const archived = await app.request(
        `/api/v1/knowledge/articles/${createdBody.data.id}/archive`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-kb-07-user': adminId,
          },
          body: JSON.stringify({ expectedEditVersion: publishedBody.data.editVersion }),
        },
      );
      await parseSuccess(archived, knowledgeArticleManagementSuccessResponseSchema);

      const replacementWorker = createKnowledgeIndexWorker({
        database: database.db,
        redisUrl: testRedisUrl,
        businessWritesAllowed: true,
        resolveEmbedding: createStaticEmbeddingResolver(createDeterministicKnowledgeEmbedder()),
        workerOptions: { lockDuration: 1000, stalledInterval: 500 },
      });
      if (!replacementWorker) throw new Error('Worker failed to restart');
      worker = replacementWorker;
      await worker.waitUntilReady();

      const deadline = Date.now() + 15_000;
      while (Date.now() < deadline) {
        const chunks = await database.db
          .select({ id: knowledgeChunk.id })
          .from(knowledgeChunk)
          .where(eq(knowledgeChunk.articleId, createdBody.data.id));
        if (chunks.length > 0) {
          throw new Error('Obsolete index job recreated chunks for archived article');
        }
        const detail = await app.request(`/api/v1/knowledge/articles/${createdBody.data.id}`, {
          headers: { 'x-kb-07-user': adminId },
        });
        const body = await parseSuccess(detail, knowledgeArticleManagementSuccessResponseSchema);
        if (body.data.publicationState === 'archived') {
          await new Promise((resolve) => setTimeout(resolve, 400));
          continue;
        }
        break;
      }

      const finalChunks = await database.db
        .select({ id: knowledgeChunk.id })
        .from(knowledgeChunk)
        .where(eq(knowledgeChunk.articleId, createdBody.data.id));
      expect(finalChunks).toHaveLength(0);
    }, 25_000);
  });
}
