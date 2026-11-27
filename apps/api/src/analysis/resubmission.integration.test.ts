import {
  apiErrorResponseSchema,
  type CurrentUser,
  ticketAnalysisSubmissionSuccessResponseSchema,
} from '@repo/contracts';
import { createDbClient, ticket, ticketAnalysis, ticketMessage, user } from '@repo/db';
import { desc, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import {
  readIsolatedTestDatabaseUrl,
  readIsolatedTestRedisUrl,
} from '../testing/isolated-test-env.js';
import { userDatabaseFixture } from '../testing/user-database-fixture.js';
import { closeResolvedTicket } from '../tickets/change-ticket-status.js';
import { createTicketAnalysisQueue } from './queue.js';
import { resubmitTicketAnalysis } from './resubmit-ticket-analysis.js';
import { createTicketAnalysisTestRuntime } from './ticket-analysis-test-runtime.js';
import { createTicketAnalysisWorker } from './worker.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const testRedisUrl = readIsolatedTestRedisUrl(process.env.TEST_REDIS_URL);

const basicResult = {
  category: 'technical' as const,
  priority: 'high' as const,
  summary: 'The export fails when a date filter is applied.',
};
const suggestedReply = 'We are investigating the filtered export failure.';

if (!testDatabaseUrl) {
  describe.skip('manual AI analysis resubmission integration', () => {});
} else {
  describe('manual AI analysis resubmission integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const queue = createTicketAnalysisQueue(testRedisUrl);
    const suffix = crypto.randomUUID();
    const customerId = `ticket-12-customer-${suffix}`;
    const agentId = `ticket-12-agent-${suffix}`;
    const otherAgentId = `ticket-12-other-agent-${suffix}`;
    const disabledAtExecutionId = `ticket-12-disabled-at-execution-${suffix}`;
    const disabledIdentityId = `ticket-12-disabled-identity-${suffix}`;
    const adminId = `ticket-12-admin-${suffix}`;
    const identities: CurrentUser[] = [
      {
        id: customerId,
        name: 'Ticket 12 Customer',
        email: `ticket-12-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: agentId,
        name: 'Ticket 12 Agent',
        email: `ticket-12-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: otherAgentId,
        name: 'Ticket 12 Other Agent',
        email: `ticket-12-other-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: disabledAtExecutionId,
        name: 'Ticket 12 Disabled at Execution',
        email: `ticket-12-disabled-execution-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: disabledIdentityId,
        name: 'Ticket 12 Disabled Identity',
        email: `ticket-12-disabled-identity-${suffix}@example.test`,
        role: 'agent',
        status: 'disabled',
      },
      {
        id: adminId,
        name: 'Ticket 12 Admin',
        email: `ticket-12-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
    ];
    const ticketIds: string[] = [];
    const workers: Array<ReturnType<typeof createTicketAnalysisWorker>> = [];
    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-ticket-12-user');
      return identities.find((identity) => identity.id === id) ?? null;
    };
    function createTestApp(
      options: {
        analysisQueue?: {
          add: (
            name: 'analyze-ticket',
            data: { ticketId: string; submissionId: string },
            options?: { jobId: string },
          ) => Promise<unknown>;
        };
        businessWritesAllowed?: boolean;
      } = {},
    ) {
      return createApp(
        'http://localhost:3410',
        async () => new Response(null, { status: 404 }),
        currentUserResolver,
        { database: database.db, ...options },
      );
    }

    const app = createTestApp({ analysisQueue: queue });
    const readOnlyQueue = { add: vi.fn(async () => undefined) };
    const readOnlyApp = createTestApp({
      analysisQueue: readOnlyQueue,
      businessWritesAllowed: false,
    });
    const acceptedQueue = { add: vi.fn(async () => undefined) };
    const acceptedQueueApp = createTestApp({ analysisQueue: acceptedQueue });

    beforeAll(async () => {
      await database.db.insert(user).values(
        identities.map((identity) => ({
          ...userDatabaseFixture({
            ...identity,
            status: identity.id === disabledAtExecutionId ? 'disabled' : identity.status,
          }),
          emailVerified: true,
        })),
      );
      await queue.waitUntilReady();
    });

    afterAll(async () => {
      await Promise.all(workers.map((worker) => worker?.close()));
      await queue.close();
      await database.db.delete(ticket).where(inArray(ticket.id, ticketIds));
      await database.db.delete(user).where(
        inArray(
          user.id,
          identities.map(({ id }) => id),
        ),
      );
      await database.pool.end();
    });

    async function createTicketFixture(
      options: {
        analysisStatus?: 'pending' | 'processing' | 'completed' | 'failed';
        replyStatus?: 'not_started' | 'processing' | 'ready' | 'insufficient_knowledge' | 'failed';
        assigneeId?: string | null;
        categoryManuallyConfirmed?: boolean;
        priorityManuallyConfirmed?: boolean;
        status?: 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed';
      } = {},
    ) {
      const now = new Date('2026-11-01T10:00:00.000Z');
      const [created] = await database.db
        .insert(ticket)
        .values({
          customerId,
          assigneeId: options.assigneeId === undefined ? agentId : options.assigneeId,
          subject: 'Filtered export failure',
          status: options.status ?? 'open',
          category: 'other',
          priority: 'medium',
          categoryManuallyConfirmed: options.categoryManuallyConfirmed ?? false,
          priorityManuallyConfirmed: options.priorityManuallyConfirmed ?? false,
          createdAt: now,
          customerUpdatedAt: now,
          supportUpdatedAt: now,
        })
        .returning({ id: ticket.id });
      if (!created) throw new Error('Ticket fixture was not created');
      ticketIds.push(created.id);
      await database.db.insert(ticketMessage).values({
        ticketId: created.id,
        authorId: customerId,
        visibility: 'public',
        body: 'The export returns an error after I apply a date filter.',
        createdAt: now,
      });
      const analysisStatus = options.analysisStatus ?? 'failed';
      const [failed] = await database.db
        .insert(ticketAnalysis)
        .values({
          ticketId: created.id,
          status: analysisStatus,
          category: analysisStatus === 'completed' ? 'technical' : null,
          priority: analysisStatus === 'completed' ? 'medium' : null,
          summary:
            analysisStatus === 'completed' ? 'Basic summary saved without a grounded reply.' : null,
          basicCompletedAt: analysisStatus === 'completed' ? now : null,
          replyStatus:
            options.replyStatus ??
            (analysisStatus === 'completed'
              ? 'ready'
              : analysisStatus === 'failed'
                ? 'failed'
                : 'not_started'),
          failureReason: analysisStatus === 'failed' ? 'timed_out' : null,
          replyFailureReason: analysisStatus === 'failed' ? 'timed_out' : null,
          createdAt: now,
          startedAt: analysisStatus === 'processing' ? now : null,
          finishedAt:
            analysisStatus === 'failed' ||
            analysisStatus === 'completed' ||
            analysisStatus === undefined
              ? now
              : null,
        })
        .returning({ id: ticketAnalysis.id });
      if (!failed) throw new Error('Failed analysis fixture was not created');
      return { ticketId: created.id, failedSubmissionId: failed.id };
    }

    async function submit(ticketId: string, userId = agentId, targetApp = app) {
      return targetApp.request(`/api/v1/tickets/${ticketId}/analysis-submissions`, {
        method: 'POST',
        headers: { 'x-ticket-12-user': userId },
      });
    }

    async function waitForAnalysisStatus(submissionId: string, expected: 'completed' | 'failed') {
      const deadline = Date.now() + 12_000;
      while (Date.now() < deadline) {
        const [analysis] = await database.db
          .select({ status: ticketAnalysis.status })
          .from(ticketAnalysis)
          .where(eq(ticketAnalysis.id, submissionId))
          .limit(1);
        if (analysis?.status === expected) return;
        await new Promise((resolve) => setTimeout(resolve, 75));
      }
      const [analysis] = await database.db
        .select({ status: ticketAnalysis.status })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, submissionId))
        .limit(1);
      throw new Error(
        `Analysis did not reach ${expected}; current status is ${analysis?.status ?? 'missing'}`,
      );
    }

    async function stopWorker(worker: NonNullable<ReturnType<typeof createTicketAnalysisWorker>>) {
      await worker.close();
      const workerIndex = workers.indexOf(worker);
      if (workerIndex >= 0) workers.splice(workerIndex, 1);
    }

    it('allows one concurrent resubmission and lets the new queue job use both ordinary attempts', async () => {
      const fixture = await createTicketFixture();
      let calls = 0;
      const worker = createTicketAnalysisWorker({
        database: database.db,
        redisUrl: testRedisUrl,
        businessWritesAllowed: true,
        runtime: createTicketAnalysisTestRuntime({
          basicFn: async () => {
            calls += 1;
            if (calls === 1) throw new Error('temporary provider failure');
            return basicResult;
          },
          reply: { outcome: 'supported', suggestedReply },
        }),
        workerOptions: { lockDuration: 1000, stalledInterval: 500 },
      });
      if (!worker) throw new Error('Worker failed to start');
      workers.push(worker);
      await worker.waitUntilReady();

      const responses = await Promise.all([submit(fixture.ticketId), submit(fixture.ticketId)]);
      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
      const accepted = responses.find((response) => response.status === 201);
      if (!accepted) throw new Error('Concurrent resubmission was not accepted');
      const payload = (await accepted.json()) as {
        success: boolean;
        data: { submissionId: string };
      };
      expect(payload.success).toBe(true);
      expect(payload.data.submissionId).not.toBe(fixture.failedSubmissionId);

      const job = await queue.getJob(payload.data.submissionId);
      expect(job?.opts.attempts).toBe(2);
      expect(job?.opts.backoff).toEqual({ type: 'fixed', delay: 3000 });
      const deadline = Date.now() + 12_000;
      let status = 'pending';
      while (Date.now() < deadline && status !== 'completed') {
        const [analysis] = await database.db
          .select({ status: ticketAnalysis.status })
          .from(ticketAnalysis)
          .where(eq(ticketAnalysis.id, payload.data.submissionId))
          .limit(1);
        status = analysis?.status ?? 'missing';
        if (status !== 'completed') await new Promise((resolve) => setTimeout(resolve, 75));
      }
      expect(status).toBe('completed');
      expect(calls).toBe(2);
      const records = await database.db
        .select({ id: ticketAnalysis.id, status: ticketAnalysis.status })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.ticketId, fixture.ticketId));
      expect(records).toHaveLength(2);
      expect(records.find(({ id }) => id === fixture.failedSubmissionId)?.status).toBe('failed');
      await stopWorker(worker);
    });

    it('keeps a late callback from an older submission from replacing the new result', async () => {
      const fixture = await createTicketFixture({ analysisStatus: 'processing' });
      let announceFirstCall: () => void = () => {};
      let releaseFirstCall: () => void = () => {};
      const firstCallStarted = new Promise<void>((resolve) => {
        announceFirstCall = resolve;
      });
      const firstCallReleased = new Promise<void>((resolve) => {
        releaseFirstCall = resolve;
      });
      let calls = 0;
      const worker = createTicketAnalysisWorker({
        database: database.db,
        redisUrl: testRedisUrl,
        businessWritesAllowed: true,
        runtime: createTicketAnalysisTestRuntime({
          basicFn: async () => {
            calls += 1;
            if (calls === 1) {
              announceFirstCall();
              await firstCallReleased;
              return {
                ...basicResult,
                category: 'billing',
                priority: 'low',
                summary: 'Stale callback result.',
              };
            }
            return basicResult;
          },
          reply: { outcome: 'supported', suggestedReply },
        }),
        workerOptions: { lockDuration: 1000, stalledInterval: 500 },
      });
      if (!worker) throw new Error('Worker failed to start');
      workers.push(worker);
      await worker.waitUntilReady();
      await queue.add(
        'analyze-ticket',
        { ticketId: fixture.ticketId, submissionId: fixture.failedSubmissionId },
        { jobId: fixture.failedSubmissionId },
      );
      await firstCallStarted;
      await database.db
        .update(ticketAnalysis)
        .set({ status: 'failed', failureReason: 'timed_out', finishedAt: new Date() })
        .where(eq(ticketAnalysis.id, fixture.failedSubmissionId));

      const response = await submit(fixture.ticketId);
      expect(response.status).toBe(201);
      const submission = ticketAnalysisSubmissionSuccessResponseSchema.parse(
        await response.json(),
      ).data;
      const deadline = Date.now() + 12_000;
      let status = 'pending';
      while (Date.now() < deadline && status !== 'completed') {
        const [analysis] = await database.db
          .select({ status: ticketAnalysis.status })
          .from(ticketAnalysis)
          .where(eq(ticketAnalysis.id, submission.submissionId))
          .limit(1);
        status = analysis?.status ?? 'missing';
        if (status !== 'completed') await new Promise((resolve) => setTimeout(resolve, 75));
      }
      expect(status).toBe('completed');

      releaseFirstCall();
      const oldJob = await queue.getJob(fixture.failedSubmissionId);
      const callbackDeadline = Date.now() + 5000;
      while (Date.now() < callbackDeadline && (await oldJob?.getState()) !== 'completed') {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      expect(await oldJob?.getState()).toBe('completed');
      expect(calls).toBe(2);
      const [latestAnalysis] = await database.db
        .select({
          id: ticketAnalysis.id,
          status: ticketAnalysis.status,
          category: ticketAnalysis.category,
          priority: ticketAnalysis.priority,
          summary: ticketAnalysis.summary,
        })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.ticketId, fixture.ticketId))
        .orderBy(desc(ticketAnalysis.createdAt), desc(ticketAnalysis.id))
        .limit(1);
      expect(latestAnalysis).toEqual({
        id: submission.submissionId,
        status: 'completed',
        category: 'technical',
        priority: 'high',
        summary: basicResult.summary,
      });
      const [ticketRecord] = await database.db
        .select({ category: ticket.category, priority: ticket.priority })
        .from(ticket)
        .where(eq(ticket.id, fixture.ticketId));
      expect(ticketRecord).toEqual({ category: 'technical', priority: 'high' });
      await stopWorker(worker);
    });

    it('records final failure after exactly two ordinary attempts for the fresh submission', async () => {
      const fixture = await createTicketFixture();
      let calls = 0;
      const worker = createTicketAnalysisWorker({
        database: database.db,
        redisUrl: testRedisUrl,
        businessWritesAllowed: true,
        runtime: createTicketAnalysisTestRuntime({
          basicFn: async () => {
            calls += 1;
            throw new Error('private provider detail');
          },
        }),
        workerOptions: { lockDuration: 1000, stalledInterval: 500 },
      });
      if (!worker) throw new Error('Worker failed to start');
      workers.push(worker);
      await worker.waitUntilReady();

      const response = await submit(fixture.ticketId);
      expect(response.status).toBe(201);
      const submission = ticketAnalysisSubmissionSuccessResponseSchema.parse(
        await response.json(),
      ).data;
      const deadline = Date.now() + 12_000;
      let status = 'pending';
      while (Date.now() < deadline && status !== 'failed') {
        const [analysis] = await database.db
          .select({ status: ticketAnalysis.status })
          .from(ticketAnalysis)
          .where(eq(ticketAnalysis.id, submission.submissionId))
          .limit(1);
        status = analysis?.status ?? 'missing';
        if (status !== 'failed') await new Promise((resolve) => setTimeout(resolve, 75));
      }
      expect(status).toBe('failed');
      const job = await queue.getJob(submission.submissionId);
      expect(job?.attemptsMade).toBe(2);
      expect(calls).toBe(2);
      const [analysis] = await database.db
        .select({ status: ticketAnalysis.status, failureReason: ticketAnalysis.failureReason })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, submission.submissionId));
      expect(analysis).toEqual({ status: 'failed', failureReason: 'provider_unavailable' });
      await stopWorker(worker);
    });

    it('reuses manual-field and Closed-ticket protection for resubmitted analysis', async () => {
      const manuallyConfirmed = await createTicketFixture({ categoryManuallyConfirmed: true });
      const manualWorker = createTicketAnalysisWorker({
        database: database.db,
        redisUrl: testRedisUrl,
        businessWritesAllowed: true,
        runtime: createTicketAnalysisTestRuntime({
          basic: { ...basicResult, category: 'billing' },
          reply: { outcome: 'supported', suggestedReply },
        }),
        workerOptions: { lockDuration: 1000, stalledInterval: 500 },
      });
      if (!manualWorker) throw new Error('Worker failed to start');
      workers.push(manualWorker);
      await manualWorker.waitUntilReady();
      const manualResponse = await submit(manuallyConfirmed.ticketId);
      expect(manualResponse.status).toBe(201);
      const manualSubmission = ticketAnalysisSubmissionSuccessResponseSchema.parse(
        await manualResponse.json(),
      ).data;
      await waitForAnalysisStatus(manualSubmission.submissionId, 'completed');
      const [manualTicket] = await database.db
        .select({
          category: ticket.category,
          priority: ticket.priority,
          categoryManuallyConfirmed: ticket.categoryManuallyConfirmed,
          priorityManuallyConfirmed: ticket.priorityManuallyConfirmed,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, manuallyConfirmed.ticketId));
      expect(manualTicket).toEqual({
        category: 'other',
        priority: 'high',
        categoryManuallyConfirmed: true,
        priorityManuallyConfirmed: false,
        customerUpdatedAt: new Date('2026-11-01T10:00:00.000Z'),
        supportUpdatedAt: new Date('2026-11-01T10:00:00.000Z'),
      });
      await stopWorker(manualWorker);

      const closing = await createTicketFixture({ status: 'resolved' });
      let announceAnalysis: () => void = () => {};
      let releaseAnalysis: () => void = () => {};
      const analysisStarted = new Promise<void>((resolve) => {
        announceAnalysis = resolve;
      });
      const analysisReleased = new Promise<void>((resolve) => {
        releaseAnalysis = resolve;
      });
      const closingWorker = createTicketAnalysisWorker({
        database: database.db,
        redisUrl: testRedisUrl,
        businessWritesAllowed: true,
        runtime: createTicketAnalysisTestRuntime({
          basicFn: async () => {
            announceAnalysis();
            await analysisReleased;
            return basicResult;
          },
          reply: { outcome: 'supported', suggestedReply },
        }),
        workerOptions: { lockDuration: 1000, stalledInterval: 500 },
      });
      if (!closingWorker) throw new Error('Worker failed to start');
      workers.push(closingWorker);
      await closingWorker.waitUntilReady();
      const closeResponse = await submit(closing.ticketId);
      expect(closeResponse.status).toBe(201);
      const closingSubmission = ticketAnalysisSubmissionSuccessResponseSchema.parse(
        await closeResponse.json(),
      ).data;
      await analysisStarted;
      const customer = identities.find((identity) => identity.id === customerId);
      if (!customer) throw new Error('Customer fixture was not found');
      expect(await closeResolvedTicket(database.db, closing.ticketId, customer)).toMatchObject({
        status: 'changed',
      });
      releaseAnalysis();
      await waitForAnalysisStatus(closingSubmission.submissionId, 'completed');
      const [closedTicket] = await database.db
        .select({ status: ticket.status, category: ticket.category, priority: ticket.priority })
        .from(ticket)
        .where(eq(ticket.id, closing.ticketId));
      expect(closedTicket).toEqual({ status: 'closed', category: 'other', priority: 'medium' });
      await stopWorker(closingWorker);
    });

    it('preserves the ticket and returns the fresh failed record when enqueueing fails', async () => {
      const fixture = await createTicketFixture();
      const unavailableQueue = {
        add: vi.fn(async () => {
          throw new Error('private Redis detail');
        }),
      };
      const failingQueueApp = createTestApp({ analysisQueue: unavailableQueue });
      const response = await submit(fixture.ticketId, agentId, failingQueueApp);

      expect(response.status).toBe(201);
      const submission = ticketAnalysisSubmissionSuccessResponseSchema.parse(
        await response.json(),
      ).data;
      expect(submission.submissionId).not.toBe(fixture.failedSubmissionId);
      expect(submission).toMatchObject({
        status: 'failed',
        failureReason: 'provider_unavailable',
      });
      expect(unavailableQueue.add).toHaveBeenCalledTimes(1);
      const [ticketRecord] = await database.db
        .select({ status: ticket.status, category: ticket.category, priority: ticket.priority })
        .from(ticket)
        .where(eq(ticket.id, fixture.ticketId));
      expect(ticketRecord).toEqual({ status: 'open', category: 'other', priority: 'medium' });
      const records = await database.db
        .select({ id: ticketAnalysis.id, status: ticketAnalysis.status })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.ticketId, fixture.ticketId));
      expect(records).toHaveLength(2);
      expect(records).toEqual(
        expect.arrayContaining([
          { id: fixture.failedSubmissionId, status: 'failed' },
          { id: submission.submissionId, status: 'failed' },
        ]),
      );
      expect(JSON.stringify(submission)).not.toContain('private');
    });

    it.each([
      { status: 'processing' as const, failureReason: null },
      { status: 'completed' as const, failureReason: null },
      { status: 'failed' as const, failureReason: 'timed_out' as const },
    ])(
      'does not replace a $status resubmission when enqueue failure is detected afterwards',
      async ({ status, failureReason }) => {
        const fixture = await createTicketFixture();
        const staleCallbackApp = createTestApp({
          analysisQueue: {
            add: vi.fn(
              async (_name: 'analyze-ticket', data: { ticketId: string; submissionId: string }) => {
                await database.db
                  .update(ticketAnalysis)
                  .set({ status, failureReason, finishedAt: new Date() })
                  .where(eq(ticketAnalysis.id, data.submissionId));
                throw new Error('redis unreachable after the stale callback');
              },
            ),
          },
        });

        const response = await submit(fixture.ticketId, agentId, staleCallbackApp);
        expect(response.status).toBe(201);
        const submission = ticketAnalysisSubmissionSuccessResponseSchema.parse(
          await response.json(),
        ).data;
        expect(submission).toMatchObject({ status: 'pending', failureReason: null });
        const [record] = await database.db
          .select({ status: ticketAnalysis.status, failureReason: ticketAnalysis.failureReason })
          .from(ticketAnalysis)
          .where(eq(ticketAnalysis.id, submission.submissionId));
        expect(record).toEqual({ status, failureReason });
      },
    );

    it('returns the pending resubmission when failure persistence is unavailable', async () => {
      const fixture = await createTicketFixture();
      const failureTrigger = `ticket_01_${suffix.replaceAll('-', '').slice(0, 12)}_fail`;
      await database.pool.query(`
        CREATE OR REPLACE FUNCTION ${failureTrigger}() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.status = 'failed' AND NEW.ticket_id = '${fixture.ticketId}' THEN
            RAISE EXCEPTION 'ticket 01 failure persistence unavailable';
          END IF;
          RETURN NEW;
        END $$
      `);
      await database.pool.query(
        `CREATE TRIGGER ${failureTrigger} BEFORE UPDATE ON ticket_analysis FOR EACH ROW EXECUTE FUNCTION ${failureTrigger}()`,
      );

      const unavailableQueue = {
        add: vi.fn(async () => {
          throw new Error('private Redis detail');
        }),
      };
      const unavailableApp = createTestApp({ analysisQueue: unavailableQueue });
      let response: Response;
      try {
        response = await submit(fixture.ticketId, agentId, unavailableApp);
      } finally {
        await database.pool.query(`DROP TRIGGER IF EXISTS ${failureTrigger} ON ticket_analysis`);
        await database.pool.query(`DROP FUNCTION IF EXISTS ${failureTrigger}()`);
      }

      expect(response.status).toBe(201);
      const submission = ticketAnalysisSubmissionSuccessResponseSchema.parse(
        await response.json(),
      ).data;
      expect(submission).toMatchObject({ status: 'pending', failureReason: null });
      expect(unavailableQueue.add).toHaveBeenCalledTimes(1);
      const [record] = await database.db
        .select({ status: ticketAnalysis.status, failureReason: ticketAnalysis.failureReason })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, submission.submissionId));
      expect(record).toEqual({ status: 'pending', failureReason: null });
    });

    it('copies saved basic output when resubmitting after reply-stage failure', async () => {
      const fixture = await createTicketFixture();
      const basicAt = new Date('2026-11-01T10:05:00.000Z');
      await database.db
        .update(ticketAnalysis)
        .set({
          status: 'failed',
          failureReason: null,
          replyFailureReason: 'provider_unavailable',
          replyStatus: 'failed',
          category: 'technical',
          priority: 'high',
          summary: 'Retained basic summary',
          basicCompletedAt: basicAt,
          suggestedReply: null,
          finishedAt: basicAt,
        })
        .where(eq(ticketAnalysis.id, fixture.failedSubmissionId));

      const response = await submit(fixture.ticketId, agentId, acceptedQueueApp);
      expect(response.status).toBe(201);
      const submission = ticketAnalysisSubmissionSuccessResponseSchema.parse(
        await response.json(),
      ).data;
      const [record] = await database.db
        .select({
          status: ticketAnalysis.status,
          category: ticketAnalysis.category,
          summary: ticketAnalysis.summary,
          basicCompletedAt: ticketAnalysis.basicCompletedAt,
          replyStatus: ticketAnalysis.replyStatus,
        })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, submission.submissionId));
      expect(record).toMatchObject({
        status: 'pending',
        category: 'technical',
        summary: 'Retained basic summary',
        replyStatus: 'not_started',
      });
      expect(record?.basicCompletedAt).not.toBeNull();
    });

    it('rejects unauthorized, closed, unfinished, stale-assignee, and read-only submissions', async () => {
      const assigned = await createTicketFixture();
      expect((await submit(assigned.ticketId, customerId)).status).toBe(403);
      expect((await submit(assigned.ticketId, otherAgentId)).status).toBe(404);
      expect((await submit(assigned.ticketId, disabledIdentityId)).status).toBe(401);

      const reassigned = await createTicketFixture();
      await database.db
        .update(ticket)
        .set({ assigneeId: otherAgentId })
        .where(eq(ticket.id, reassigned.ticketId));
      expect((await submit(reassigned.ticketId, agentId)).status).toBe(404);
      expect((await submit(reassigned.ticketId, otherAgentId, acceptedQueueApp)).status).toBe(201);

      const staleExecution = await createTicketFixture();
      await database.db
        .update(ticket)
        .set({ assigneeId: otherAgentId })
        .where(eq(ticket.id, staleExecution.ticketId));
      const formerAssignee = identities.find((identity) => identity.id === agentId);
      if (!formerAssignee) throw new Error('Former Agent fixture was not found');
      await expect(
        resubmitTicketAnalysis(database.db, staleExecution.ticketId, formerAssignee, true),
      ).resolves.toEqual({ status: 'not_found' });
      const untouched = await database.db
        .select({ id: ticketAnalysis.id })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.ticketId, staleExecution.ticketId));
      expect(untouched).toEqual([{ id: staleExecution.failedSubmissionId }]);

      const inactiveAtExecution = await createTicketFixture({
        assigneeId: disabledAtExecutionId,
      });
      const inactiveResponse = await submit(inactiveAtExecution.ticketId, disabledAtExecutionId);
      expect(inactiveResponse.status).toBe(401);

      const closed = await createTicketFixture({ status: 'closed' });
      expect((await submit(closed.ticketId)).status).toBe(409);
      for (const analysisStatus of ['pending', 'processing', 'completed'] as const) {
        const unfinished = await createTicketFixture({ analysisStatus });
        expect((await submit(unfinished.ticketId)).status).toBe(409);
      }

      const insufficientKnowledge = await createTicketFixture({
        analysisStatus: 'completed',
        replyStatus: 'insufficient_knowledge',
      });
      expect((await submit(insufficientKnowledge.ticketId)).status).toBe(409);

      const adminTicket = await createTicketFixture({ assigneeId: otherAgentId });
      expect((await submit(adminTicket.ticketId, adminId, acceptedQueueApp)).status).toBe(201);

      const readOnlyFixture = await createTicketFixture();
      const readOnlyResponse = await submit(readOnlyFixture.ticketId, agentId, readOnlyApp);
      expect(readOnlyResponse.status).toBe(403);
      expect(apiErrorResponseSchema.parse(await readOnlyResponse.json()).error.code).toBe(
        'READ_ONLY_MODE',
      );
      expect(readOnlyQueue.add).not.toHaveBeenCalled();
      const readOnlyRecords = await database.db
        .select({ status: ticketAnalysis.status })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.ticketId, readOnlyFixture.ticketId));
      expect(readOnlyRecords).toEqual([{ status: 'failed' }]);
    });
  });
}
