import {
  createDbClient,
  providerConfiguration,
  providerDefault,
  ticket,
  ticketAnalysis,
  ticketMessage,
  user,
} from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { knowledgeEmbeddingDimensions } from '../knowledge/embedding.js';
import type { RetrievedPublicKnowledgeChunk } from '../knowledge/retrieve-public-knowledge-chunks.js';
import { createApiKeyCipher } from '../providers/api-key-cipher.js';
import { createAnalysisProviderResolver } from '../providers/resolve-analysis-provider.js';
import {
  readIsolatedTestDatabaseUrl,
  readIsolatedTestRedisUrl,
} from '../testing/isolated-test-env.js';
import type { TicketBasicAnalysisOutput } from './analyzer.js';
import { createTicketAnalysisQueue, ticketAnalysisJobName } from './queue.js';
import {
  createDefaultTicketAnalysisRuntime,
  createTicketAnalysisWorker,
  type TicketAnalysisRuntime,
} from './worker.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const testRedisUrl = readIsolatedTestRedisUrl(process.env.TEST_REDIS_URL);

const basicResult: TicketBasicAnalysisOutput = {
  category: 'technical',
  priority: 'high',
  summary: '导出在筛选日期时失败。',
};
const suggestedReply = '根据公开知识库，请在设置中执行导出重置。';
const defaultChunks: RetrievedPublicKnowledgeChunk[] = [
  { content: 'Deterministic knowledge chunk for tests.', sectionContext: 'Testing', distance: 0 },
];

type CompletionBody = {
  model: string;
  messages: Array<{ role: string; content: string }>;
  response_format?: { type?: string };
  thinking?: unknown;
};

type CapturedProviderRequest = {
  url: string;
  apiKey: string | null;
  body: CompletionBody;
};

function completion(content: string) {
  return Response.json({
    id: 'chatcmpl-test',
    object: 'chat.completion',
    created: 1_799_999_999,
    model: 'mock-model',
    choices: [
      {
        index: 0,
        message: { role: 'assistant', content },
        finish_reason: 'stop',
      },
    ],
    usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
  });
}

function isReplyRequest(body: CompletionBody): boolean {
  return body.messages.some(
    (message) => message.role === 'system' && message.content.includes('knowledge chunks'),
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

function createMockProvider(
  respond?: (request: CapturedProviderRequest, index: number) => Response | Promise<Response>,
) {
  const requests: CapturedProviderRequest[] = [];
  const fetchMock: typeof fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : input.toString();
    if (typeof init?.body !== 'string') throw new Error('Provider request did not include JSON');
    const body = JSON.parse(init.body) as CompletionBody;
    const request = {
      url,
      apiKey: new Headers(init.headers).get('authorization'),
      body,
    };
    requests.push(request);
    if (respond) return respond(request, requests.length - 1);
    return completion(
      JSON.stringify(isReplyRequest(body) ? { outcome: 'supported', suggestedReply } : basicResult),
    );
  };
  return { fetch: fetchMock, requests };
}

if (!testDatabaseUrl || !testRedisUrl) {
  describe.skip('analysis provider runtime integration', () => {});
} else {
  describe('analysis provider runtime integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const cipher = createApiKeyCipher(Buffer.alloc(32, 21));
    const queue = createTicketAnalysisQueue(testRedisUrl);
    const suffix = crypto.randomUUID();
    const userIds: string[] = [];
    const ticketIds: string[] = [];
    const configurationIds: string[] = [];
    const workers: Array<Awaited<ReturnType<typeof createTicketAnalysisWorker>>> = [];

    beforeAll(async () => {
      await queue.waitUntilReady();
      await queue.obliterate({ force: true });
    });

    afterEach(async () => {
      await Promise.all(workers.map((worker) => worker?.close()));
      workers.length = 0;
      await setAnalysisDefault(null);
    });

    afterAll(async () => {
      await queue.close();
      await setAnalysisDefault(null);
      if (configurationIds.length > 0) {
        await database.db
          .delete(providerConfiguration)
          .where(inArray(providerConfiguration.id, configurationIds));
      }
      await database.db.delete(ticket).where(inArray(ticket.id, ticketIds));
      await database.db.delete(user).where(inArray(user.id, userIds));
      await database.pool.end();
    });

    async function setAnalysisDefault(providerConfigurationId: string | null) {
      await database.db
        .insert(providerDefault)
        .values({ providerType: 'analysis', providerConfigurationId: null })
        .onConflictDoNothing({ target: providerDefault.providerType });
      await database.db
        .update(providerDefault)
        .set({ providerConfigurationId, updatedAt: new Date() })
        .where(eq(providerDefault.providerType, 'analysis'));
    }

    async function createProvider(options: {
      key: string;
      baseURL: string;
      model?: string;
      apiKeyEncrypted?: string;
    }) {
      const [row] = await database.db
        .insert(providerConfiguration)
        .values({
          providerType: 'analysis',
          displayName: `AI 02 ${crypto.randomUUID().slice(0, 8)}`,
          baseUrl: options.baseURL,
          modelId: options.model ?? 'analysis-model',
          apiKeyEncrypted: options.apiKeyEncrypted ?? cipher.encrypt(options.key, 'analysis'),
          requestDimensions: false,
        })
        .returning({ id: providerConfiguration.id });
      if (!row) throw new Error('Provider configuration was not created');
      configurationIds.push(row.id);
      return row.id;
    }

    async function createPendingTicket(label: string, options: { savedBasic?: boolean } = {}) {
      const customerId = `ai-02-customer-${suffix}-${label}`;
      userIds.push(customerId);
      await database.db.insert(user).values({
        id: customerId,
        name: `AI 02 Customer ${label}`,
        email: `ai-02-customer-${suffix}-${label}@example.test`,
        role: 'customer',
        status: 'active',
        emailVerified: true,
      });
      const activityAt = new Date('2026-11-01T10:00:00.000Z');
      const [createdTicket] = await database.db
        .insert(ticket)
        .values({
          customerId,
          subject: `导出日期筛选失败 ${label}`,
          status: 'open',
          category: 'other',
          priority: 'medium',
          createdAt: activityAt,
          customerUpdatedAt: activityAt,
          supportUpdatedAt: activityAt,
        })
        .returning({ id: ticket.id });
      if (!createdTicket) throw new Error('Ticket fixture was not created');
      ticketIds.push(createdTicket.id);
      await database.db.insert(ticketMessage).values({
        ticketId: createdTicket.id,
        authorId: customerId,
        visibility: 'public',
        body: '点击日期筛选后，账单导出一直返回错误。',
        createdAt: activityAt,
      });
      const [analysis] = await database.db
        .insert(ticketAnalysis)
        .values({
          ticketId: createdTicket.id,
          status: 'pending',
          createdAt: activityAt,
          ...(options.savedBasic
            ? {
                category: basicResult.category,
                priority: basicResult.priority,
                summary: basicResult.summary,
                basicCompletedAt: new Date('2026-11-01T10:05:00.000Z'),
                replyStatus: 'not_started' as const,
              }
            : {}),
        })
        .returning({ id: ticketAnalysis.id });
      if (!analysis) throw new Error('Analysis fixture was not created');
      return { ticketId: createdTicket.id, submissionId: analysis.id };
    }

    function createRuntime(fetchImpl: typeof fetch) {
      const resolver = createAnalysisProviderResolver({
        database: database.db,
        cipher,
      });
      let loads = 0;
      const productionRuntime = createDefaultTicketAnalysisRuntime({
        database,
        resolveAnalysisProvider: async () => {
          loads += 1;
          return resolver();
        },
        fetch: fetchImpl,
        loadActiveEmbeddingContext: async () => null,
      });
      const runtime: TicketAnalysisRuntime = {
        ...productionRuntime,
        loadRetrievalContext: async () => ({
          activationId: '00000000-0000-4000-8000-000000000003',
          embedTicketInput: async () =>
            Array.from({ length: knowledgeEmbeddingDimensions }, () => 0),
          retrievePublicChunks: async () => defaultChunks,
        }),
      };
      return { runtime, loadCount: () => loads };
    }

    async function startWorker(runtime: TicketAnalysisRuntime) {
      const worker = createTicketAnalysisWorker({
        database: database.db,
        redisUrl: testRedisUrl,
        businessWritesAllowed: true,
        runtime,
        workerOptions: { lockDuration: 500, stalledInterval: 250 },
      });
      if (!worker) throw new Error('Worker failed to start');
      workers.push(worker);
      await worker.waitUntilReady();
      return worker;
    }

    async function enqueue(ticketId: string, submissionId: string) {
      return queue.add(ticketAnalysisJobName, { ticketId, submissionId }, { jobId: submissionId });
    }

    async function waitForRow(
      submissionId: string,
      predicate: (row: {
        status: string;
        replyStatus: string;
        failureReason: string | null;
        replyFailureReason: string | null;
        category: string | null;
        priority: string | null;
        summary: string | null;
        suggestedReply: string | null;
        basicCompletedAt: Date | null;
      }) => boolean,
    ) {
      const deadline = Date.now() + 12_000;
      while (Date.now() < deadline) {
        const [row] = await database.db
          .select({
            status: ticketAnalysis.status,
            replyStatus: ticketAnalysis.replyStatus,
            failureReason: ticketAnalysis.failureReason,
            replyFailureReason: ticketAnalysis.replyFailureReason,
            category: ticketAnalysis.category,
            priority: ticketAnalysis.priority,
            summary: ticketAnalysis.summary,
            suggestedReply: ticketAnalysis.suggestedReply,
            basicCompletedAt: ticketAnalysis.basicCompletedAt,
          })
          .from(ticketAnalysis)
          .where(eq(ticketAnalysis.id, submissionId));
        if (row && predicate(row)) return row;
        await new Promise((resolve) => setTimeout(resolve, 75));
      }
      const [row] = await database.db
        .select({
          status: ticketAnalysis.status,
          replyStatus: ticketAnalysis.replyStatus,
          failureReason: ticketAnalysis.failureReason,
          replyFailureReason: ticketAnalysis.replyFailureReason,
          category: ticketAnalysis.category,
          priority: ticketAnalysis.priority,
          summary: ticketAnalysis.summary,
          suggestedReply: ticketAnalysis.suggestedReply,
          basicCompletedAt: ticketAnalysis.basicCompletedAt,
        })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, submissionId));
      throw new Error(`Analysis did not reach the expected state: ${JSON.stringify(row ?? null)}`);
    }

    async function waitForRequests(mock: ReturnType<typeof createMockProvider>, count: number) {
      const deadline = Date.now() + 12_000;
      while (Date.now() < deadline) {
        if (mock.requests.length >= count) return;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error(`Mock provider did not receive ${count} requests`);
    }

    it('calls only Chat Completions in JSON mode and freezes one provider snapshot per attempt', async () => {
      const baseURL = 'https://analysis-a.example.test/v1';
      const firstConfigurationId = await createProvider({
        key: 'test-key-a',
        baseURL,
        model: 'analysis-model-a',
      });
      await setAnalysisDefault(firstConfigurationId);

      const basicStarted = deferred<void>();
      const releaseBasic = deferred<void>();
      const mock = createMockProvider(async (request) => {
        if (!isReplyRequest(request.body)) {
          basicStarted.resolve();
          await releaseBasic.promise;
        }
        return completion(
          JSON.stringify(
            isReplyRequest(request.body) ? { outcome: 'supported', suggestedReply } : basicResult,
          ),
        );
      });
      const { runtime, loadCount } = createRuntime(mock.fetch);
      await startWorker(runtime);

      const first = await createPendingTicket('frozen');
      await enqueue(first.ticketId, first.submissionId);
      await basicStarted.promise;

      const secondConfigurationId = await createProvider({
        key: 'test-key-b',
        baseURL: 'https://analysis-b.example.test/v1',
        model: 'analysis-model-b',
      });
      await setAnalysisDefault(secondConfigurationId);
      releaseBasic.resolve();

      await waitForRow(first.submissionId, (row) => row.status === 'completed');
      expect(loadCount()).toBe(1);
      expect(mock.requests).toHaveLength(2);
      expect(mock.requests.map((request) => request.url)).toEqual([
        `${baseURL}/chat/completions`,
        `${baseURL}/chat/completions`,
      ]);
      for (const request of mock.requests) {
        expect(request.apiKey).toBe('Bearer test-key-a');
        expect(request.body.model).toBe('analysis-model-a');
        expect(request.body.response_format?.type).toBe('json_object');
        expect(request.body).not.toHaveProperty('thinking');
      }

      const second = await createPendingTicket('new-default');
      await enqueue(second.ticketId, second.submissionId);
      await waitForRow(second.submissionId, (row) => row.status === 'completed');

      expect(loadCount()).toBe(2);
      expect(mock.requests).toHaveLength(4);
      for (const request of mock.requests.slice(2)) {
        expect(request.url).toBe('https://analysis-b.example.test/v1/chat/completions');
        expect(request.apiKey).toBe('Bearer test-key-b');
        expect(request.body.model).toBe('analysis-model-b');
        expect(request.body.response_format?.type).toBe('json_object');
      }
    });

    it('picks up a newly activated default on the next attempt after a failure without restarting the Worker', async () => {
      const firstConfigurationId = await createProvider({
        key: 'test-key-a',
        baseURL: 'https://analysis-a.example.test/v1',
        model: 'analysis-model-a',
      });
      await setAnalysisDefault(firstConfigurationId);

      const mock = createMockProvider((request) => {
        if (request.apiKey === 'Bearer test-key-a') {
          return Response.json(
            { error: { message: 'temporary provider failure' } },
            { status: 503 },
          );
        }
        return completion(
          JSON.stringify(
            isReplyRequest(request.body) ? { outcome: 'supported', suggestedReply } : basicResult,
          ),
        );
      });
      const { runtime, loadCount } = createRuntime(mock.fetch);
      await startWorker(runtime);

      const fixture = await createPendingTicket('retry-new-default');
      await enqueue(fixture.ticketId, fixture.submissionId);
      await waitForRequests(mock, 1);

      const secondConfigurationId = await createProvider({
        key: 'test-key-b',
        baseURL: 'https://analysis-b.example.test/v1',
        model: 'analysis-model-b',
      });
      await setAnalysisDefault(secondConfigurationId);

      await waitForRow(fixture.submissionId, (row) => row.status === 'completed');
      expect(loadCount()).toBe(2);
      expect(mock.requests[0]?.apiKey).toBe('Bearer test-key-a');
      expect(mock.requests.slice(1)).toHaveLength(2);
      for (const request of mock.requests.slice(1)) {
        expect(request.apiKey).toBe('Bearer test-key-b');
        expect(request.url).toBe('https://analysis-b.example.test/v1/chat/completions');
        expect(request.body.model).toBe('analysis-model-b');
      }
      const job = await queue.getJob(fixture.submissionId);
      expect(job?.attemptsMade).toBe(2);
    });

    it('uses an edited inactive key only after that configuration is explicitly activated', async () => {
      const activeConfigurationId = await createProvider({
        key: 'test-key-active',
        baseURL: 'https://analysis-active.example.test/v1',
        model: 'analysis-model-active',
      });
      const inactiveConfigurationId = await createProvider({
        key: 'test-key-inactive-before',
        baseURL: 'https://analysis-inactive.example.test/v1',
        model: 'analysis-model-inactive',
      });
      await setAnalysisDefault(activeConfigurationId);

      const mock = createMockProvider();
      const { runtime, loadCount } = createRuntime(mock.fetch);
      await startWorker(runtime);

      const first = await createPendingTicket('inactive-before-edit');
      await enqueue(first.ticketId, first.submissionId);
      await waitForRow(first.submissionId, (row) => row.status === 'completed');
      expect(mock.requests.map((request) => request.apiKey)).toEqual([
        'Bearer test-key-active',
        'Bearer test-key-active',
      ]);

      await database.db
        .update(providerConfiguration)
        .set({
          apiKeyEncrypted: cipher.encrypt('test-key-inactive-after', 'analysis'),
          updatedAt: new Date(),
        })
        .where(eq(providerConfiguration.id, inactiveConfigurationId));

      const second = await createPendingTicket('inactive-after-edit');
      await enqueue(second.ticketId, second.submissionId);
      await waitForRow(second.submissionId, (row) => row.status === 'completed');
      expect(mock.requests.slice(2).map((request) => request.apiKey)).toEqual([
        'Bearer test-key-active',
        'Bearer test-key-active',
      ]);

      await setAnalysisDefault(inactiveConfigurationId);
      const third = await createPendingTicket('inactive-activated');
      await enqueue(third.ticketId, third.submissionId);
      await waitForRow(third.submissionId, (row) => row.status === 'completed');
      expect(loadCount()).toBe(3);
      expect(mock.requests.slice(4).map((request) => request.apiKey)).toEqual([
        'Bearer test-key-inactive-after',
        'Bearer test-key-inactive-after',
      ]);
    });

    it('marks basic failure as provider_unavailable after the final attempt when no analysis default exists', async () => {
      await setAnalysisDefault(null);
      const mock = createMockProvider();
      const { runtime, loadCount } = createRuntime(mock.fetch);
      await startWorker(runtime);

      const fixture = await createPendingTicket('missing-default');
      await enqueue(fixture.ticketId, fixture.submissionId);

      const row = await waitForRow(fixture.submissionId, (current) => current.status === 'failed');
      expect(row.failureReason).toBe('provider_unavailable');
      expect(row.category).toBeNull();
      expect(row.summary).toBeNull();
      expect(loadCount()).toBe(2);
      expect(mock.requests).toHaveLength(0);
      const job = await queue.getJob(fixture.submissionId);
      expect(job?.attemptsMade).toBe(2);
    });

    it('keeps saved basic output and marks reply provider_unavailable when the default key cannot be decrypted', async () => {
      const configurationId = await createProvider({
        key: 'unused',
        baseURL: 'https://analysis-broken.example.test/v1',
        model: 'analysis-model-broken',
        apiKeyEncrypted: 'v1.invalid-envelope',
      });
      await setAnalysisDefault(configurationId);
      const mock = createMockProvider();
      const { runtime, loadCount } = createRuntime(mock.fetch);
      await startWorker(runtime);

      const fixture = await createPendingTicket('undecryptable-key', { savedBasic: true });
      await enqueue(fixture.ticketId, fixture.submissionId);

      const row = await waitForRow(
        fixture.submissionId,
        (current) => current.status === 'failed' && current.replyStatus === 'failed',
      );
      expect(row.failureReason).toBeNull();
      expect(row.replyFailureReason).toBe('provider_unavailable');
      expect(row.summary).toBe(basicResult.summary);
      expect(row.category).toBe(basicResult.category);
      expect(row.priority).toBe(basicResult.priority);
      expect(row.basicCompletedAt).not.toBeNull();
      expect(loadCount()).toBe(2);
      expect(mock.requests).toHaveLength(0);
      const job = await queue.getJob(fixture.submissionId);
      expect(job?.attemptsMade).toBe(2);
    });
  });
}
