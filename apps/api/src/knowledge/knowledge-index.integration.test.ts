import {
  type CurrentUser,
  knowledgeArticleManagementSuccessResponseSchema,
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
import { createDeterministicKnowledgeEmbedder, KnowledgeEmbeddingError } from './embedding.js';
import { createKnowledgeIndexQueue } from './index-queue.js';
import { createKnowledgeIndexWorker } from './index-worker.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const testRedisUrl = readIsolatedTestRedisUrl(process.env.TEST_REDIS_URL);

if (!testDatabaseUrl || !testRedisUrl) {
  describe.skip('knowledge public indexing integration', () => {});
} else {
  describe('knowledge public indexing integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const queue = createKnowledgeIndexQueue(testRedisUrl);
    const suffix = crypto.randomUUID();
    const adminId = `kb-06-admin-${suffix}`;
    const createdCategoryIds: string[] = [];
    const createdArticleIds: string[] = [];
    let activation: TestEmbeddingActivation;
    let worker: NonNullable<ReturnType<typeof createKnowledgeIndexWorker>>;

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-kb-06-user');
      if (id !== adminId) return null;
      const [record] = await database.db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: userAccountStatus,
        })
        .from(user)
        .where(eq(user.id, adminId))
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
      await database.db.insert(user).values({
        id: adminId,
        name: 'KB 06 Admin',
        email: `kb-06-admin-${suffix}@example.test`,
        role: 'admin',
        banned: false,
        emailVerified: true,
      });
      activation = await createTestEmbeddingActivation(database.db, {
        label: `kb06-${suffix.slice(0, 8)}`,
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
      await database.db.delete(user).where(eq(user.id, adminId));
      if (activation) await deleteTestEmbeddingActivation(database.db, activation);
      await database.pool.end();
    });

    async function createCategory() {
      const response = await app.request('/api/v1/knowledge/categories', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-06-user': adminId,
        },
        body: JSON.stringify({ name: `KB06-${suffix.slice(0, 8)}-${createdCategoryIds.length}` }),
      });
      const body = await parseSuccess(response, knowledgeCategorySuccessResponseSchema);
      createdCategoryIds.push(body.data.id);
      return body.data.id;
    }

    async function waitForIndexState(articleId: string, status: string) {
      const deadline = Date.now() + 20_000;
      while (Date.now() < deadline) {
        const detail = await app.request(`/api/v1/knowledge/articles/${articleId}`, {
          headers: { 'x-kb-06-user': adminId },
        });
        const body = await parseSuccess(detail, knowledgeArticleManagementSuccessResponseSchema);
        if (body.data.indexing.status === status) return body.data;
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      throw new Error(`Timed out waiting for index status ${status}`);
    }

    it('publishes Public knowledge, indexes it atomically, and rejects stale manual retry identities', async () => {
      const categoryId = await createCategory();
      const created = await app.request('/api/v1/knowledge/articles', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-06-user': adminId,
        },
        body: JSON.stringify({
          title: 'Export limits',
          body: '# Setup\n\nUse CSV export for seven-day windows.',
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
            'x-kb-06-user': adminId,
          },
          body: JSON.stringify({ expectedEditVersion: 1 }),
        },
      );
      const publishedBody = await parseSuccess(
        published,
        knowledgeArticleManagementSuccessResponseSchema,
      );
      expect(publishedBody.data.indexing).toEqual({ status: 'pending' });

      const available = await waitForIndexState(createdBody.data.id, 'available');
      expect(available.indexing).toEqual({ status: 'available' });

      const chunks = await database.db
        .select({ id: knowledgeChunk.id, ordinal: knowledgeChunk.ordinal })
        .from(knowledgeChunk)
        .where(eq(knowledgeChunk.articleId, createdBody.data.id));
      expect(chunks.length).toBeGreaterThan(0);

      const blockedRetry = await app.request(
        `/api/v1/knowledge/articles/${createdBody.data.id}/index-submissions`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-kb-06-user': adminId,
          },
          body: JSON.stringify({ expectedEditVersion: available.editVersion }),
        },
      );
      expect(blockedRetry.status).toBe(422);
    });

    it('records final failure after native retries and accepts a fresh retry submission', async () => {
      const categoryId = await createCategory();
      const created = await app.request('/api/v1/knowledge/articles', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-06-user': adminId,
        },
        body: JSON.stringify({
          title: 'Webhook retries',
          body: '# Retries\n\nWait thirty seconds between attempts.',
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
      const failingWorker = createKnowledgeIndexWorker({
        database: database.db,
        redisUrl: testRedisUrl,
        businessWritesAllowed: true,
        resolveEmbedding: createStaticEmbeddingResolver(async () => {
          throw new KnowledgeEmbeddingError('provider_unavailable');
        }),
        workerOptions: { lockDuration: 1000, stalledInterval: 500 },
      });
      if (!failingWorker) throw new Error('Failing worker did not start');
      await failingWorker.waitUntilReady();

      const published = await app.request(
        `/api/v1/knowledge/articles/${createdBody.data.id}/publish`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-kb-06-user': adminId,
          },
          body: JSON.stringify({ expectedEditVersion: 1 }),
        },
      );
      await parseSuccess(published, knowledgeArticleManagementSuccessResponseSchema);

      const failed = await waitForIndexState(createdBody.data.id, 'failed');
      expect(failed.indexing).toEqual({
        status: 'failed',
        failureReason: 'provider_unavailable',
      });

      await failingWorker.close();
      const restartedWorker = createKnowledgeIndexWorker({
        database: database.db,
        redisUrl: testRedisUrl,
        businessWritesAllowed: true,
        resolveEmbedding: createStaticEmbeddingResolver(createDeterministicKnowledgeEmbedder()),
        workerOptions: { lockDuration: 1000, stalledInterval: 500 },
      });
      if (!restartedWorker) throw new Error('Worker failed to restart');
      worker = restartedWorker;
      await worker.waitUntilReady();

      const retry = await app.request(
        `/api/v1/knowledge/articles/${createdBody.data.id}/index-submissions`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-kb-06-user': adminId,
          },
          body: JSON.stringify({ expectedEditVersion: failed.editVersion }),
        },
      );
      const retryBody = await parseSuccess(retry, knowledgeArticleManagementSuccessResponseSchema);
      expect(retryBody.data.indexing).toEqual({ status: 'pending' });

      const available = await waitForIndexState(createdBody.data.id, 'available');
      expect(available.indexing).toEqual({ status: 'available' });
    });
  });
}
