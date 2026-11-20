import { apiErrorResponseSchema, type CurrentUser } from '@repo/contracts';
import { createDbClient, knowledgeArticle, ticketAnalysis } from '@repo/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { createKnowledgeIndexQueue, knowledgeIndexJobName } from '../knowledge/index-queue.js';
import { createKnowledgeIndexWorker } from '../knowledge/index-worker.js';
import { readIsolatedTestRedisUrl } from '../testing/isolated-test-env.js';
import { demoTicketId } from './demo-fixture-ids.js';
import {
  demoEmbeddingActivationId,
  demoKnowledgeArticleId,
  demoKnowledgeCategoryId,
} from './demo-knowledge-fixtures.js';
import { purgeDemoKnowledgeFixtures } from './purge-demo-knowledge-fixtures.js';
import { purgeDemoTicketFixtures } from './purge-demo-ticket-fixtures.js';
import { seedDemoData } from './seed.js';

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
const testRedisUrl = readIsolatedTestRedisUrl(process.env.TEST_REDIS_URL);
const seedSecret = 'ticket-11-demo-read-only-seed-secret-at-least-32-chars';

if (!testDatabaseUrl) {
  describe.skip('demo read-only release smoke', () => {});
} else {
  describe('demo read-only release smoke', () => {
    const database = createDbClient(testDatabaseUrl);
    const admin: CurrentUser = {
      id: 'demo-admin',
      name: '苏芮',
      email: 'su.rui@supportdesk.example',
      role: 'admin',
      status: 'active',
    };
    const knowledgeIndexQueue = { add: vi.fn(async () => ({ id: 'must-not-enqueue' })) };
    const analysisQueue = { add: vi.fn(async () => ({ id: 'must-not-enqueue' })) };
    const readOnlyApp = createApp(
      'http://localhost:3410',
      async () => new Response(null, { status: 404 }),
      async (request) => {
        const id = request.headers.get('x-demo-user');
        return id === admin.id ? admin : null;
      },
      {
        database: database.db,
        businessWritesAllowed: false,
        knowledgeIndexQueue,
        analysisQueue,
      },
    );

    beforeAll(async () => {
      await seedDemoData(database.db, seedSecret);
    });

    afterAll(async () => {
      await purgeDemoKnowledgeFixtures(database.db);
      await purgeDemoTicketFixtures(database.db);
      await database.pool.end();
    });

    it('keeps scoped demo knowledge reads available after seed', async () => {
      const list = await readOnlyApp.request('/api/v1/knowledge/articles', {
        headers: { 'x-demo-user': admin.id },
      });
      expect(list.status).toBe(200);
      const body = (await list.json()) as { data: { items: { id: string }[] } };
      expect(
        body.data.items.some((item) => item.id === demoKnowledgeArticleId('csv-utf8-export')),
      ).toBe(true);
      const detail = await readOnlyApp.request(
        `/api/v1/knowledge/articles/${demoKnowledgeArticleId('csv-utf8-export')}`,
        { headers: { 'x-demo-user': admin.id } },
      );
      expect(detail.status).toBe(200);
    });

    it('blocks knowledge mutations and queue enqueue in read-only demo mode', async () => {
      const categoryId = demoKnowledgeCategoryId('accounts');
      const articleId = demoKnowledgeArticleId('workspace-export-wip');

      const createCategory = await readOnlyApp.request('/api/v1/knowledge/categories', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-demo-user': admin.id,
        },
        body: JSON.stringify({ name: `Read only ${crypto.randomUUID()}` }),
      });
      expect(createCategory.status).toBe(403);
      expect(apiErrorResponseSchema.parse(await createCategory.json()).error.code).toBe(
        'READ_ONLY_MODE',
      );

      const createArticle = await readOnlyApp.request('/api/v1/knowledge/articles', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-demo-user': admin.id,
        },
        body: JSON.stringify({
          title: 'Blocked',
          body: 'read-only',
          categoryId,
          visibility: 'public',
        }),
      });
      expect(createArticle.status).toBe(403);

      const publish = await readOnlyApp.request(`/api/v1/knowledge/articles/${articleId}/publish`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-demo-user': admin.id,
        },
        body: JSON.stringify({ expectedEditVersion: 1 }),
      });
      expect(publish.status).toBe(403);
      expect(knowledgeIndexQueue.add).not.toHaveBeenCalled();

      const resubmit = await readOnlyApp.request(
        `/api/v1/knowledge/articles/${demoKnowledgeArticleId('invitation-deliverability')}/index-submissions`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-demo-user': admin.id,
          },
          body: JSON.stringify({ expectedEditVersion: 1 }),
        },
      );
      expect(resubmit.status).toBe(403);
      expect(knowledgeIndexQueue.add).not.toHaveBeenCalled();
    });

    it('blocks ticket analysis resubmission in read-only demo mode', async () => {
      const ticketId = demoTicketId('recovery-email');
      await database.db
        .update(ticketAnalysis)
        .set({ status: 'failed', failureReason: 'provider_unavailable' })
        .where(eq(ticketAnalysis.ticketId, ticketId));

      const response = await readOnlyApp.request(
        `/api/v1/tickets/${ticketId}/analysis-submissions`,
        {
          method: 'POST',
          headers: { 'x-demo-user': admin.id },
        },
      );
      expect(response.status).toBe(403);
      expect(apiErrorResponseSchema.parse(await response.json()).error.code).toBe('READ_ONLY_MODE');
      expect(analysisQueue.add).not.toHaveBeenCalled();
    });

    it('does not start the knowledge index Worker while business writes are read only', () => {
      expect(
        createKnowledgeIndexWorker({
          database: database.db,
          redisUrl: testRedisUrl ?? 'redis://127.0.0.1:6379',
          businessWritesAllowed: false,
          resolveEmbedding: async () => ({ status: 'stale' }),
        }),
      ).toBeNull();
    });

    if (testRedisUrl) {
      it('leaves pending demo index rows unchanged when no Worker consumes the queue', async () => {
        const queue = createKnowledgeIndexQueue(testRedisUrl);
        const pendingArticleId = demoKnowledgeArticleId('public-reindex-pending');
        const [article] = await database.db
          .select()
          .from(knowledgeArticle)
          .where(eq(knowledgeArticle.id, pendingArticleId))
          .limit(1);
        if (!article?.indexSubmissionId)
          throw new Error('Demo pending article missing submission id');
        await queue.add(
          knowledgeIndexJobName,
          {
            articleId: pendingArticleId,
            publishedRevision: article.publishedRevision ?? 1,
            indexSubmissionId: article.indexSubmissionId,
            activationId: article.indexActivationId ?? demoEmbeddingActivationId,
          },
          { jobId: article.indexSubmissionId, removeOnComplete: true, removeOnFail: true },
        );
        await new Promise((resolve) => setTimeout(resolve, 500));
        const [unchanged] = await database.db
          .select({ indexState: knowledgeArticle.indexState })
          .from(knowledgeArticle)
          .where(eq(knowledgeArticle.id, pendingArticleId))
          .limit(1);
        expect(unchanged?.indexState).toBe('pending');
        await queue.close();
      });
    }
  });
}
