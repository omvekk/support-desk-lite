import {
  type CurrentUser,
  embeddingRebuildSummarySuccessResponseSchema,
  knowledgeArticleManagementSuccessResponseSchema,
  knowledgeCategorySuccessResponseSchema,
  providerConfigurationActivationSuccessResponseSchema,
  providerConfigurationSuccessResponseSchema,
} from '@repo/contracts';
import {
  createDbClient,
  embeddingActivation,
  knowledgeArticle,
  knowledgeCategory,
  knowledgeChunk,
  providerConfiguration,
  providerDefault,
  user,
} from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import {
  createDeterministicKnowledgeEmbedder,
  KnowledgeEmbeddingError,
} from '../knowledge/embedding.js';
import { createKnowledgeIndexQueue } from '../knowledge/index-queue.js';
import type { KnowledgeIndexEmbeddingResolver } from '../knowledge/index-worker.js';
import { createKnowledgeIndexWorker } from '../knowledge/index-worker.js';
import { retrieveEligiblePublicKnowledgeChunks } from '../knowledge/retrieve-public-knowledge-chunks.js';
import {
  readIsolatedTestDatabaseUrl,
  readIsolatedTestRedisUrl,
} from '../testing/isolated-test-env.js';
import { createApiKeyCipher } from './api-key-cipher.js';
import {
  loadActiveEmbeddingContext,
  loadEmbeddingContextForActivation,
} from './embedding-context.js';
import { loadEmbeddingRebuildSummary } from './embedding-rebuild-summary.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const testRedisUrl = readIsolatedTestRedisUrl(process.env.TEST_REDIS_URL);

if (!testDatabaseUrl || !testRedisUrl) {
  describe.skip('embedding activation and rebuild integration', () => {});
} else {
  describe('embedding activation and rebuild integration', { timeout: 40_000 }, () => {
    const database = createDbClient(testDatabaseUrl);
    const queue = createKnowledgeIndexQueue(testRedisUrl);
    const cipher = createApiKeyCipher(Buffer.alloc(32, 13));
    const embed = createDeterministicKnowledgeEmbedder();
    const suffix = crypto.randomUUID();
    const adminId = `ai-03-admin-${suffix}`;
    const configurationIds: string[] = [];
    const articleIds: string[] = [];
    let categoryId: string;
    let worker: ReturnType<typeof createKnowledgeIndexWorker> = null;

    const admin: CurrentUser = {
      id: adminId,
      name: 'AI 03 Admin',
      email: `ai-03-admin-${suffix}@example.test`,
      role: 'admin',
      status: 'active',
    };

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      if (request.headers.get('x-ai-03-user') !== adminId) return null;
      return admin;
    };

    const app = createApp(
      'http://localhost:3410',
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      {
        database: database.db,
        businessWritesAllowed: true,
        apiKeyCipher: cipher,
        knowledgeIndexQueue: queue,
      },
    );
    const readOnlyApp = createApp(
      'http://localhost:3410',
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      {
        database: database.db,
        businessWritesAllowed: false,
        apiKeyCipher: cipher,
        knowledgeIndexQueue: queue,
      },
    );

    function headers() {
      return { 'content-type': 'application/json', 'x-ai-03-user': adminId };
    }

    async function parseSuccess<T>(response: Response, schema: { parse: (value: unknown) => T }) {
      expect(response.status).toBeGreaterThanOrEqual(200);
      expect(response.status).toBeLessThan(300);
      return schema.parse(await response.json());
    }

    async function createConfiguration(options: { label: string; requestDimensions?: boolean }) {
      const response = await app.request('/api/v1/providers', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({
          providerType: 'embedding',
          displayName: `Embedding ${options.label}`,
          baseUrl: `https://${options.label}.embedding.example.test/v1`,
          modelId: `embedding-${options.label}`,
          apiKey: `sk-${options.label}`,
          requestDimensions: options.requestDimensions ?? false,
        }),
      });
      const body = await parseSuccess(response, providerConfigurationSuccessResponseSchema);
      configurationIds.push(body.data.id);
      return body.data;
    }

    async function activate(configurationId: string) {
      const response = await app.request(`/api/v1/providers/${configurationId}/default`, {
        method: 'POST',
        headers: headers(),
      });
      return parseSuccess(response, providerConfigurationActivationSuccessResponseSchema);
    }

    async function summary() {
      const response = await app.request('/api/v1/providers/embedding-rebuild', {
        headers: { 'x-ai-03-user': adminId },
      });
      return parseSuccess(response, embeddingRebuildSummarySuccessResponseSchema);
    }

    async function createArticle(options: {
      title: string;
      body: string;
      visibility?: 'public' | 'internal';
    }) {
      const response = await app.request('/api/v1/knowledge/articles', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({
          title: options.title,
          body: options.body,
          categoryId,
          visibility: options.visibility ?? 'public',
        }),
      });
      const body = await parseSuccess(response, knowledgeArticleManagementSuccessResponseSchema);
      articleIds.push(body.data.id);
      return body.data;
    }

    async function publish(articleId: string, expectedEditVersion: number) {
      const response = await app.request(`/api/v1/knowledge/articles/${articleId}/publish`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ expectedEditVersion }),
      });
      return parseSuccess(response, knowledgeArticleManagementSuccessResponseSchema);
    }

    async function archive(articleId: string, expectedEditVersion: number) {
      const response = await app.request(`/api/v1/knowledge/articles/${articleId}/archive`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ expectedEditVersion }),
      });
      return parseSuccess(response, knowledgeArticleManagementSuccessResponseSchema);
    }

    async function detail(articleId: string) {
      const response = await app.request(`/api/v1/knowledge/articles/${articleId}`, {
        headers: { 'x-ai-03-user': adminId },
      });
      return parseSuccess(response, knowledgeArticleManagementSuccessResponseSchema);
    }

    async function waitForIndexStatus(articleId: string, status: string) {
      const deadline = Date.now() + 25_000;
      while (Date.now() < deadline) {
        const body = await detail(articleId);
        if (body.data.indexing.status === status) return body.data;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      throw new Error(`Timed out waiting for index status ${status}`);
    }

    async function startWorker(resolveEmbedding: KnowledgeIndexEmbeddingResolver) {
      const started = createKnowledgeIndexWorker({
        database: database.db,
        redisUrl: testRedisUrl,
        businessWritesAllowed: true,
        resolveEmbedding,
        workerOptions: { lockDuration: 30_000, stalledInterval: 5_000 },
      });
      if (!started) throw new Error('Worker failed to start');
      worker = started;
      await worker.waitUntilReady();
    }

    async function stopWorker() {
      await worker?.close();
      worker = null;
    }

    async function chunksFor(articleId: string) {
      return database.db
        .select({
          activationId: knowledgeChunk.activationId,
          indexSubmissionId: knowledgeChunk.indexSubmissionId,
          publishedRevision: knowledgeChunk.publishedRevision,
          content: knowledgeChunk.content,
        })
        .from(knowledgeChunk)
        .where(eq(knowledgeChunk.articleId, articleId));
    }

    async function retrieve(activationId: string, content: string) {
      const [embedding] = await embed([content]);
      if (!embedding) throw new Error('Query embedding missing');
      return retrieveEligiblePublicKnowledgeChunks(database, activationId, embedding);
    }

    function staticResolver(embedder = embed): KnowledgeIndexEmbeddingResolver {
      return async () => ({ status: 'ready', embed: embedder });
    }

    beforeAll(async () => {
      // The isolated database is shared between files, so start from an empty
      // knowledge corpus to make aggregate rebuild counts deterministic.
      await database.db.delete(knowledgeChunk);
      await database.db.delete(knowledgeArticle);
      await database.db.delete(knowledgeCategory);
      await queue.obliterate({ force: true });
      await database.db.insert(user).values({
        id: adminId,
        name: admin.name,
        email: admin.email,
        role: 'admin',
        status: 'active',
        emailVerified: true,
      });
      const category = await app.request('/api/v1/knowledge/categories', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ name: `AI03-${suffix.slice(0, 8)}` }),
      });
      const categoryBody = await parseSuccess(category, knowledgeCategorySuccessResponseSchema);
      categoryId = categoryBody.data.id;
    });

    afterEach(async () => {
      await stopWorker();
      if (articleIds.length > 0) {
        await database.db
          .delete(knowledgeChunk)
          .where(inArray(knowledgeChunk.articleId, articleIds));
        await database.db.delete(knowledgeArticle).where(inArray(knowledgeArticle.id, articleIds));
        articleIds.length = 0;
      }
      await queue.obliterate({ force: true });
    }, 30_000);

    afterAll(async () => {
      await stopWorker();
      await queue.close();
      if (articleIds.length > 0) {
        await database.db
          .delete(knowledgeChunk)
          .where(inArray(knowledgeChunk.articleId, articleIds));
        await database.db.delete(knowledgeArticle).where(inArray(knowledgeArticle.id, articleIds));
      }
      await database.db
        .delete(providerDefault)
        .where(eq(providerDefault.providerType, 'embedding'));
      if (configurationIds.length > 0) {
        await database.db
          .delete(embeddingActivation)
          .where(inArray(embeddingActivation.providerConfigurationId, configurationIds));
        await database.db
          .delete(providerConfiguration)
          .where(inArray(providerConfiguration.id, configurationIds));
      }
      await database.db.delete(knowledgeCategory).where(eq(knowledgeCategory.id, categoryId));
      await database.db.delete(user).where(eq(user.id, adminId));
      await database.pool.end();
    });

    it('reports an empty rebuild with zero jobs and applies the activation to a later publication', async () => {
      const configuration = await createConfiguration({ label: 'empty' });

      const activation = await activate(configuration.id);
      expect(activation.data.changed).toBe(true);
      expect(activation.data.embeddingRebuild).toMatchObject({
        status: 'empty',
        totalArticles: 0,
        completedArticles: 0,
        failedArticles: 0,
        eligibleArticleCount: 0,
        providerConfigurationId: configuration.id,
      });
      const counts = await queue.getJobCounts('wait', 'active', 'delayed');
      expect(counts.wait).toBe(0);
      expect(counts.active).toBe(0);
      expect(counts.delayed).toBe(0);

      const repeated = await activate(configuration.id);
      expect(repeated.data.changed).toBe(false);
      expect(repeated.data.embeddingRebuild).toMatchObject({
        activationId: activation.data.embeddingRebuild?.activationId,
        providerConfigurationId: configuration.id,
        status: 'empty',
        totalArticles: 0,
        completedArticles: 0,
        failedArticles: 0,
        eligibleArticleCount: 0,
        superseded: false,
      });
      expect((await queue.getJobCounts('wait', 'active', 'delayed')).wait).toBe(0);

      await startWorker(staticResolver());
      const article = await createArticle({
        title: 'Later publication',
        body: '# Later\n\nActivation applies to this article.',
      });
      await publish(article.id, article.editVersion);
      await waitForIndexStatus(article.id, 'available');
      const chunks = await chunksFor(article.id);
      expect(chunks).toHaveLength(1);
      const current = await summary();
      expect(current.data.status).toBe('completed');
      expect(current.data.totalArticles).toBe(1);
      expect(chunks[0]?.activationId).toBe(current.data.activationId);
    });

    it('resolves the active configuration once and treats an unusable job configuration as a retryable failure', async () => {
      const configuration = await createConfiguration({
        label: 'resolver',
        requestDimensions: true,
      });
      const activation = await activate(configuration.id);
      const activationId = activation.data.embeddingRebuild?.activationId as string;
      const dependencies = {
        database: database.db,
        apiKeyCipher: cipher,
        fetch: async () => new Response('{}', { status: 200 }),
      };

      const active = await loadActiveEmbeddingContext(dependencies);
      expect(active.status).toBe('ready');
      if (active.status !== 'ready') throw new Error('Expected an active context');
      expect(active.context.activationId).toBe(activationId);
      expect(active.context.providerConfigurationId).toBe(configuration.id);
      expect(active.context.modelId).toBe('embedding-resolver');
      expect(active.context.requestDimensions).toBe(true);

      const article = await createArticle({
        title: 'Unavailable job configuration',
        body: '# Unavailable\n\nThe activation is current but the provider is unusable.',
      });
      const published = await publish(article.id, article.editVersion);
      expect(published.data.indexing).toEqual({ status: 'pending' });
      await startWorker(async () => ({ status: 'unavailable' }));
      const failed = await waitForIndexStatus(article.id, 'failed');
      expect(failed.indexing).toEqual({
        status: 'failed',
        failureReason: 'provider_unavailable',
      });
      const stillActive = await loadEmbeddingContextForActivation(dependencies, activationId);
      expect(stillActive.status).toBe('ready');
    });

    it('isolates two 1024-dimensional activations even when vectors are identical', async () => {
      const first = await createConfiguration({ label: 'space-a', requestDimensions: true });
      const second = await createConfiguration({ label: 'space-b', requestDimensions: false });
      const activatedFirst = await activate(first.id);
      await startWorker(staticResolver());
      const article = await createArticle({
        title: 'Vector space isolation',
        body: '# Isolation\n\nIdentical vectors must not cross activations.',
      });
      await publish(article.id, article.editVersion);
      await waitForIndexStatus(article.id, 'available');
      const firstChunks = await chunksFor(article.id);
      expect(firstChunks).toHaveLength(1);
      expect(firstChunks[0]?.activationId).toBe(activatedFirst.data.embeddingRebuild?.activationId);
      const content = firstChunks[0]?.content as string;
      const firstVectorRows = await database.pool.query<{ embedding: string }>(
        'SELECT embedding::text AS embedding FROM knowledge_chunk WHERE article_id = $1',
        [article.id],
      );
      const firstVector = firstVectorRows.rows[0]?.embedding;
      expect(
        await retrieve(activatedFirst.data.embeddingRebuild?.activationId ?? '', content),
      ).toHaveLength(1);

      await stopWorker();
      const activatedSecond = await activate(second.id);
      expect(activatedSecond.data.changed).toBe(true);
      expect(activatedSecond.data.embeddingRebuild).toMatchObject({
        status: 'rebuilding',
        totalArticles: 1,
        completedArticles: 0,
        failedArticles: 0,
      });
      expect((await detail(article.id)).data.indexing).toEqual({ status: 'pending' });
      expect(
        (
          await loadEmbeddingContextForActivation(
            {
              database: database.db,
              apiKeyCipher: cipher,
              fetch: async () => new Response('{}', { status: 200 }),
            },
            activatedFirst.data.embeddingRebuild?.activationId as string,
          )
        ).status,
      ).toBe('stale');

      // Old chunks remain in storage but are ineligible in both directions.
      expect(
        await retrieve(activatedFirst.data.embeddingRebuild?.activationId ?? '', content),
      ).toHaveLength(0);
      expect(
        await retrieve(activatedSecond.data.embeddingRebuild?.activationId ?? '', content),
      ).toHaveLength(0);

      await startWorker(staticResolver());
      await waitForIndexStatus(article.id, 'available');
      const secondChunks = await chunksFor(article.id);
      expect(secondChunks).toHaveLength(1);
      expect(secondChunks[0]?.activationId).toBe(
        activatedSecond.data.embeddingRebuild?.activationId,
      );
      const secondVectorRows = await database.pool.query<{ embedding: string }>(
        'SELECT embedding::text AS embedding FROM knowledge_chunk WHERE article_id = $1',
        [article.id],
      );
      expect(secondVectorRows.rows[0]?.embedding).toBe(firstVector);
      expect(
        await retrieve(activatedFirst.data.embeddingRebuild?.activationId ?? '', content),
      ).toHaveLength(0);
      expect(
        await retrieve(activatedSecond.data.embeddingRebuild?.activationId ?? '', content),
      ).toHaveLength(1);

      const completed = await summary();
      expect(completed.data.status).toBe('completed');
      expect(completed.data.totalArticles).toBe(1);
      expect(completed.data.completedArticles).toBe(1);
    });

    it('does not fall back to complete old vectors while the active rebuild is blocked', async () => {
      const first = await createConfiguration({ label: 'old-vectors' });
      const second = await createConfiguration({ label: 'new-empty' });
      await activate(first.id);
      await startWorker(staticResolver());
      const article = await createArticle({
        title: 'Old vectors only',
        body: '# Old\n\nOnly the previous activation completed.',
      });
      await publish(article.id, article.editVersion);
      await waitForIndexStatus(article.id, 'available');
      const oldChunks = await chunksFor(article.id);
      expect(oldChunks.length).toBeGreaterThan(0);
      await stopWorker();

      const activatedSecond = await activate(second.id);
      expect(activatedSecond.data.embeddingRebuild?.status).toBe('rebuilding');
      expect((await detail(article.id)).data.indexing).toEqual({ status: 'pending' });
      expect(
        await retrieve(
          activatedSecond.data.embeddingRebuild?.activationId ?? '',
          oldChunks[0]?.content as string,
        ),
      ).toHaveLength(0);
      // The complete old space is no longer the article's current activation.
      expect(
        await retrieve(
          (await chunksFor(article.id))[0]?.activationId ?? '',
          oldChunks[0]?.content as string,
        ),
      ).toHaveLength(0);
    });

    it('lets a superseded in-flight job finish without inserting vectors or failing the newer activation', async () => {
      const first = await createConfiguration({ label: 'superseded-a' });
      const second = await createConfiguration({ label: 'superseded-b' });
      await activate(first.id);
      const article = await createArticle({
        title: 'Superseded job',
        body: '# Superseded\n\nThe first activation job starts before the switch.',
      });

      let releaseFirst!: () => void;
      let markFirstStarted!: () => void;
      let releaseSecond!: () => void;
      let markSecondStarted!: () => void;
      const firstStarted = new Promise<void>((resolve) => {
        markFirstStarted = resolve;
      });
      const secondStarted = new Promise<void>((resolve) => {
        markSecondStarted = resolve;
      });
      const firstGate = new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });
      const secondGate = new Promise<void>((resolve) => {
        releaseSecond = resolve;
      });
      const firstActivationId = (
        await database.db
          .select({ id: embeddingActivation.id })
          .from(providerDefault)
          .innerJoin(
            embeddingActivation,
            eq(embeddingActivation.id, providerDefault.embeddingActivationId),
          )
          .where(eq(providerDefault.providerType, 'embedding'))
      )[0]?.id;
      await startWorker(async (activationId) => ({
        status: 'ready',
        embed: async (inputs) => {
          if (activationId === firstActivationId) {
            markFirstStarted();
            await firstGate;
          } else {
            markSecondStarted();
            await secondGate;
          }
          return embed(inputs);
        },
      }));

      await publish(article.id, article.editVersion);
      await firstStarted;
      const activatedSecond = await activate(second.id);
      const secondActivationId = activatedSecond.data.embeddingRebuild?.activationId;

      releaseFirst();
      await secondStarted;
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(['pending', 'processing']).toContain((await detail(article.id)).data.indexing.status);
      expect(
        (await chunksFor(article.id)).filter((chunk) => chunk.activationId !== secondActivationId),
      ).toHaveLength(0);

      releaseSecond();
      await waitForIndexStatus(article.id, 'available');
      const chunks = await chunksFor(article.id);
      expect(chunks).toHaveLength(1);
      expect(chunks[0]?.activationId).toBe(secondActivationId);
    });

    it('discards a held publication when a newer revision becomes current', async () => {
      const configuration = await createConfiguration({ label: 'publication-overlap' });
      await activate(configuration.id);
      const article = await createArticle({
        title: 'Publication overlap',
        body: '# Revision one\n\nHeld revision one embedding.',
      });

      let releaseFirst!: () => void;
      let markFirstStarted!: () => void;
      const firstStarted = new Promise<void>((resolve) => {
        markFirstStarted = resolve;
      });
      const firstGate = new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });
      let calls = 0;
      await startWorker(async () => ({
        status: 'ready',
        embed: async (inputs) => {
          calls += 1;
          if (calls === 1) {
            markFirstStarted();
            await firstGate;
          }
          return embed(inputs);
        },
      }));

      const firstPublish = await publish(article.id, article.editVersion);
      await firstStarted;
      const secondPublish = await publish(article.id, firstPublish.data.editVersion);
      expect(secondPublish.data.published?.revision).toBe(2);

      releaseFirst();
      await waitForIndexStatus(article.id, 'available');
      const current = await detail(article.id);
      expect(current.data.published?.revision).toBe(2);
      const chunks = await chunksFor(article.id);
      expect(chunks.length).toBeGreaterThan(0);
      expect(chunks.every((chunk) => chunk.publishedRevision === 2)).toBe(true);
      expect(new Set(chunks.map((chunk) => chunk.indexSubmissionId)).size).toBe(1);
    });

    it('publishes only the newest activation when activations overlap', async () => {
      const first = await createConfiguration({ label: 'activation-a' });
      const second = await createConfiguration({ label: 'activation-b' });
      const third = await createConfiguration({ label: 'activation-c' });
      const activatedFirst = await activate(first.id);
      const article = await createArticle({
        title: 'Activation overlap',
        body: '# Activations\n\nOnly the last activation is current.',
      });

      let releaseFirst!: () => void;
      let markFirstStarted!: () => void;
      const firstStarted = new Promise<void>((resolve) => {
        markFirstStarted = resolve;
      });
      const firstGate = new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });
      await startWorker(async (activationId) => {
        if (activationId === activatedFirst.data.embeddingRebuild?.activationId) {
          return {
            status: 'ready',
            embed: async (inputs) => {
              markFirstStarted();
              await firstGate;
              return embed(inputs);
            },
          };
        }
        return { status: 'ready', embed };
      });

      await publish(article.id, article.editVersion);
      await firstStarted;
      await activate(second.id);
      const activatedThird = await activate(third.id);
      releaseFirst();
      await waitForIndexStatus(article.id, 'available');

      const thirdActivationId = activatedThird.data.embeddingRebuild?.activationId;
      expect((await summary()).data.activationId).toBe(thirdActivationId);
      const activations = await database.db
        .select({
          id: embeddingActivation.id,
          supersededAt: embeddingActivation.supersededAt,
        })
        .from(embeddingActivation)
        .where(
          inArray(embeddingActivation.id, [
            activatedFirst.data.embeddingRebuild?.activationId as string,
            activatedThird.data.embeddingRebuild?.activationId as string,
          ]),
        );
      expect(activations.find((row) => row.id === thirdActivationId)?.supersededAt).toBeNull();
      expect(
        activations.find((row) => row.id === activatedFirst.data.embeddingRebuild?.activationId)
          ?.supersededAt,
      ).not.toBeNull();
      const chunks = await chunksFor(article.id);
      expect(chunks).toHaveLength(1);
      expect(chunks[0]?.activationId).toBe(thirdActivationId);
    });

    it('records completed_with_failures and retries under the same activation', async () => {
      const configuration = await createConfiguration({ label: 'retry' });
      await activate(configuration.id);
      await startWorker(async () => ({
        status: 'ready',
        embed: async (inputs) => {
          if (inputs.some((input) => input.includes('FAILING-MARKER'))) {
            throw new KnowledgeEmbeddingError('provider_unavailable');
          }
          return embed(inputs);
        },
      }));

      const first = await createArticle({
        title: 'Successful one',
        body: '# One\n\nSuccessful content one.',
      });
      const second = await createArticle({
        title: 'Successful two',
        body: '# Two\n\nSuccessful content two.',
      });
      const failing = await createArticle({
        title: 'Failing article',
        body: '# Failing\n\nFAILING-MARKER content.',
      });
      await publish(first.id, first.editVersion);
      await publish(second.id, second.editVersion);
      const failingPublished = await publish(failing.id, failing.editVersion);
      expect(failingPublished.data.indexing).toEqual({ status: 'pending' });
      await waitForIndexStatus(first.id, 'available');
      await waitForIndexStatus(second.id, 'available');

      const failed = await waitForIndexStatus(failing.id, 'failed');
      expect(failed.indexing).toEqual({
        status: 'failed',
        failureReason: 'provider_unavailable',
      });
      const withFailures = await summary();
      expect(withFailures.data).toMatchObject({
        status: 'completed_with_failures',
        totalArticles: 3,
        completedArticles: 2,
        failedArticles: 1,
        eligibleArticleCount: 3,
      });

      const internal = await createArticle({
        title: 'Internal publication',
        body: 'Internal only.',
        visibility: 'internal',
      });
      await publish(internal.id, internal.editVersion);
      const draft = await createArticle({
        title: 'Draft only',
        body: 'Draft only.',
      });
      const archived = await createArticle({
        title: 'Archived publication',
        body: 'Archived only.',
      });
      const archivedPublished = await publish(archived.id, archived.editVersion);
      await archive(archived.id, archivedPublished.data.editVersion);
      expect((await detail(draft.id)).data.indexing).toEqual({ status: 'not_applicable' });
      expect((await detail(internal.id)).data.indexing).toEqual({ status: 'not_applicable' });
      expect((await detail(archived.id)).data.indexing).toEqual({ status: 'not_applicable' });
      expect((await summary()).data).toMatchObject({
        totalArticles: 3,
        eligibleArticleCount: 3,
        status: 'completed_with_failures',
      });

      await stopWorker();
      await startWorker(staticResolver());
      const retry = await app.request(
        `/api/v1/knowledge/articles/${failing.id}/index-submissions`,
        {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({ expectedEditVersion: failed.editVersion }),
        },
      );
      const retried = await parseSuccess(retry, knowledgeArticleManagementSuccessResponseSchema);
      expect(retried.data.indexing).toEqual({ status: 'pending' });
      await waitForIndexStatus(failing.id, 'available');
      const completed = await summary();
      expect(completed.data).toMatchObject({
        status: 'completed',
        totalArticles: 3,
        completedArticles: 3,
        failedArticles: 0,
      });
    });

    it('loads an explicit activation summary without mixing another activation counts', async () => {
      const firstConfiguration = await createConfiguration({ label: 'explicit-first' });
      const secondConfiguration = await createConfiguration({ label: 'explicit-second' });

      const firstActivation = await activate(firstConfiguration.id);
      const firstActivationId = firstActivation.data.embeddingRebuild?.activationId;
      if (!firstActivationId) throw new Error('Expected the first activation summary');
      expect(firstActivation.data.embeddingRebuild?.providerConfigurationId).toBe(
        firstConfiguration.id,
      );
      expect(firstActivation.data.embeddingRebuild?.superseded).toBe(false);

      const article = await createArticle({
        title: 'Explicit activation article',
        body: '# Explicit\n\nThis article belongs to the first activation.',
      });
      await publish(article.id, article.editVersion);

      const firstSummary = await summary();
      expect(firstSummary.data).toMatchObject({
        activationId: firstActivationId,
        providerConfigurationId: firstConfiguration.id,
        status: 'rebuilding',
        totalArticles: 1,
      });

      const secondActivation = await activate(secondConfiguration.id);
      expect(secondActivation.data.embeddingRebuild?.providerConfigurationId).toBe(
        secondConfiguration.id,
      );
      expect(secondActivation.data.embeddingRebuild?.activationId).not.toBe(firstActivationId);

      const explicitFirst = await loadEmbeddingRebuildSummary(database.db, {
        activationId: firstActivationId,
      });
      expect(explicitFirst).toMatchObject({
        activationId: firstActivationId,
        providerConfigurationId: firstConfiguration.id,
        status: 'empty',
        totalArticles: 0,
        completedArticles: 0,
        failedArticles: 0,
        superseded: true,
      });
      expect((await summary()).data).toMatchObject({
        activationId: secondActivation.data.embeddingRebuild?.activationId,
        providerConfigurationId: secondConfiguration.id,
        status: 'rebuilding',
        totalArticles: 1,
        superseded: false,
      });
    });

    it('keeps concurrent embedding activation responses on their own activation', async () => {
      const firstConfiguration = await createConfiguration({ label: 'concurrent-first' });
      const secondConfiguration = await createConfiguration({ label: 'concurrent-second' });

      const responses = await Promise.all(
        [firstConfiguration.id, secondConfiguration.id].map((configurationId) =>
          app.request(`/api/v1/providers/${configurationId}/default`, {
            method: 'POST',
            headers: headers(),
          }),
        ),
      );
      const bodies = await Promise.all(
        responses.map(async (response) => {
          expect(response.status).toBe(200);
          return providerConfigurationActivationSuccessResponseSchema.parse(await response.json());
        }),
      );

      for (const body of bodies) {
        expect(body.data.embeddingRebuild?.providerConfigurationId).toBe(
          body.data.default.providerConfigurationId,
        );
        expect(body.data.embeddingRebuild?.activationId).toBeTruthy();
      }
      expect(new Set(bodies.map((body) => body.data.embeddingRebuild?.activationId)).size).toBe(2);
    });

    it('reports a superseded activation response with its transaction-captured count', async () => {
      const firstConfiguration = await createConfiguration({ label: 'superseded-response-a' });
      const secondConfiguration = await createConfiguration({ label: 'superseded-response-b' });
      const firstArticle = await createArticle({
        title: 'Superseded response article one',
        body: '# Superseded response one\n\nThe first switch captured this affected article.',
      });
      const secondArticle = await createArticle({
        title: 'Superseded response article two',
        body: '# Superseded response two\n\nThe first switch captured this affected article.',
      });
      const thirdArticle = await createArticle({
        title: 'Superseded response article three',
        body: '# Superseded response three\n\nThe first switch captured this affected article.',
      });
      const firstPublished = await publish(firstArticle.id, firstArticle.editVersion);
      const secondPublished = await publish(secondArticle.id, secondArticle.editVersion);
      await publish(thirdArticle.id, thirdArticle.editVersion);

      let releaseFirstJob!: () => void;
      let markFirstJobBlocked!: () => void;
      const firstJobBlocked = new Promise<void>((resolve) => {
        markFirstJobBlocked = resolve;
      });
      const firstJobGate = new Promise<void>((resolve) => {
        releaseFirstJob = resolve;
      });
      let blocked = false;
      const gatedQueue = {
        add: async (
          name: Parameters<typeof queue.add>[0],
          data: Parameters<typeof queue.add>[1],
          options: Parameters<typeof queue.add>[2],
        ) => {
          if (!blocked) {
            blocked = true;
            markFirstJobBlocked();
            await firstJobGate;
          }
          return queue.add(name, data, options);
        },
      };
      const gatedApp = createApp(
        'http://localhost:3410',
        async () => new Response(null, { status: 404 }),
        currentUserResolver,
        {
          database: database.db,
          businessWritesAllowed: true,
          apiKeyCipher: cipher,
          knowledgeIndexQueue: gatedQueue,
        },
      );

      const firstResponse = gatedApp.request(`/api/v1/providers/${firstConfiguration.id}/default`, {
        method: 'POST',
        headers: headers(),
      });
      await firstJobBlocked;

      // Archive two of the three articles A captured before B activates, so the
      // live corpus has only one article when B switches. A's response must
      // still report its own transaction-captured count of three.
      await archive(firstArticle.id, firstPublished.data.editVersion);
      await archive(secondArticle.id, secondPublished.data.editVersion);

      const secondResponse = await gatedApp.request(
        `/api/v1/providers/${secondConfiguration.id}/default`,
        {
          method: 'POST',
          headers: headers(),
        },
      );
      const secondBody = await parseSuccess(
        secondResponse,
        providerConfigurationActivationSuccessResponseSchema,
      );
      expect(secondBody.data.embeddingRebuild).toMatchObject({
        providerConfigurationId: secondConfiguration.id,
        status: 'rebuilding',
        totalArticles: 1,
        completedArticles: 0,
        failedArticles: 0,
        superseded: false,
      });

      releaseFirstJob();
      const firstBody = await parseSuccess(
        await firstResponse,
        providerConfigurationActivationSuccessResponseSchema,
      );
      expect(firstBody.data.embeddingRebuild).toMatchObject({
        activationId: firstBody.data.embeddingRebuild?.activationId,
        providerConfigurationId: firstConfiguration.id,
        status: 'rebuilding',
        totalArticles: 3,
        completedArticles: 0,
        failedArticles: 0,
        superseded: true,
      });
      expect((await summary()).data).toMatchObject({
        activationId: secondBody.data.embeddingRebuild?.activationId,
        providerConfigurationId: secondConfiguration.id,
        status: 'rebuilding',
        totalArticles: 1,
        superseded: false,
      });
    });

    it('rejects read-only activation without DB or queue changes while keeping the summary readable', async () => {
      const configuration = await createConfiguration({ label: 'read-only' });
      const before = await summary();
      const beforeCounts = await queue.getJobCounts('wait', 'active', 'delayed');

      const response = await readOnlyApp.request(`/api/v1/providers/${configuration.id}/default`, {
        method: 'POST',
        headers: headers(),
      });
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe('READ_ONLY_MODE');

      const after = await summary();
      expect(after.data).toEqual(before.data);
      const afterCounts = await queue.getJobCounts('wait', 'active', 'delayed');
      expect(afterCounts).toEqual(beforeCounts);

      const readable = await readOnlyApp.request('/api/v1/providers/embedding-rebuild', {
        headers: { 'x-ai-03-user': adminId },
      });
      expect(readable.status).toBe(200);
      embeddingRebuildSummarySuccessResponseSchema.parse(await readable.json());
    });
  });
}
