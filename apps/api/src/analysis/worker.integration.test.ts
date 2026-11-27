import { type ChildProcess, spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { CurrentUser } from '@repo/contracts';
import { createDbClient, ticket, ticketAnalysis, ticketMessage, user } from '@repo/db';
import { Worker } from 'bullmq';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  readIsolatedTestDatabaseUrl,
  readIsolatedTestRedisUrl,
} from '../testing/isolated-test-env.js';
import { userDatabaseFixture } from '../testing/user-database-fixture.js';
import { closeResolvedTicket } from '../tickets/change-ticket-status.js';
import { readTicketDetail } from '../tickets/read-ticket.js';
import { updateTicketAssignee } from '../tickets/update-ticket-assignee.js';
import { updateTicketFields } from '../tickets/update-ticket-fields.js';
import { TicketAnalysisError } from './analyzer.js';
import {
  createTicketAnalysisQueue,
  redisConnectionOptions,
  type TicketAnalysisJobData,
  ticketAnalysisJobDefaults,
  ticketAnalysisJobName,
  ticketAnalysisQueueName,
} from './queue.js';
import { createTicketAnalysisTestRuntime } from './ticket-analysis-test-runtime.js';
import {
  createTicketAnalysisProcessor,
  createTicketAnalysisWorker,
  type TicketAnalysisRuntime,
} from './worker.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const testRedisUrl = readIsolatedTestRedisUrl(process.env.TEST_REDIS_URL);

const basicResult = {
  category: 'technical' as const,
  priority: 'high' as const,
  summary: '导出在筛选日期时失败。',
};
const suggestedReply = '你好，我们正在调查日期筛选导出失败的问题。';

function successRuntime(
  overrides?: Parameters<typeof createTicketAnalysisTestRuntime>[0],
): TicketAnalysisRuntime {
  return createTicketAnalysisTestRuntime({
    basic: basicResult,
    reply: { outcome: 'supported', suggestedReply },
    ...overrides,
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

if (!testDatabaseUrl) {
  describe.skip('ticket AI analysis Worker integration', () => {});
} else {
  describe('ticket AI analysis Worker integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const queue = createTicketAnalysisQueue(testRedisUrl);
    const suffix = crypto.randomUUID();
    const userIds: string[] = [];
    const ticketIds: string[] = [];
    const workers: Array<Awaited<ReturnType<typeof createTicketAnalysisWorker>>> = [];

    beforeAll(async () => {
      await queue.waitUntilReady();
      await queue.obliterate({ force: true });
    });

    afterAll(async () => {
      await Promise.all(workers.map((worker) => worker?.close()));
      await queue.close();
      await database.db.delete(ticket).where(inArray(ticket.id, ticketIds));
      await database.db.delete(user).where(inArray(user.id, userIds));
      await database.pool.end();
    });

    async function createPendingTicket(label: string) {
      const customerId = `ticket-10-customer-${suffix}-${label}`;
      const agentId = `ticket-10-agent-${suffix}-${label}`;
      const otherAgentId = `ticket-10-agent-b-${suffix}-${label}`;
      const adminId = `ticket-10-admin-${suffix}-${label}`;
      const identities: CurrentUser[] = [
        {
          id: customerId,
          name: `Ticket 10 Customer ${label}`,
          email: `ticket-10-customer-${suffix}-${label}@example.test`,
          role: 'customer',
          status: 'active',
        },
        {
          id: agentId,
          name: `Ticket 10 Agent ${label}`,
          email: `ticket-10-agent-${suffix}-${label}@example.test`,
          role: 'agent',
          status: 'active',
        },
        {
          id: otherAgentId,
          name: `Ticket 10 Agent B ${label}`,
          email: `ticket-10-agent-b-${suffix}-${label}@example.test`,
          role: 'agent',
          status: 'active',
        },
        {
          id: adminId,
          name: `Ticket 10 Admin ${label}`,
          email: `ticket-10-admin-${suffix}-${label}@example.test`,
          role: 'admin',
          status: 'active',
        },
      ];
      userIds.push(customerId, agentId, otherAgentId, adminId);
      await database.db
        .insert(user)
        .values(
          identities.map((identity) => ({ ...userDatabaseFixture(identity), emailVerified: true })),
        );
      const activityAt = new Date('2026-11-01T10:00:00.000Z');
      const [createdTicket] = await database.db
        .insert(ticket)
        .values({
          customerId,
          assigneeId: agentId,
          subject: `导出日期筛选失败 ${label}`,
          status: 'open',
          category: 'other',
          priority: 'medium',
          categoryManuallyConfirmed: false,
          priorityManuallyConfirmed: false,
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
        .values({ ticketId: createdTicket.id, status: 'pending', createdAt: activityAt })
        .returning({ id: ticketAnalysis.id });
      if (!analysis) throw new Error('Analysis fixture was not created');
      return {
        ticketId: createdTicket.id,
        submissionId: analysis.id,
        customerId,
        agent: identities[1] as CurrentUser,
        otherAgent: identities[2] as CurrentUser,
        admin: identities[3] as CurrentUser,
        customer: identities[0] as CurrentUser,
      };
    }

    async function startWorker(
      runtime: TicketAnalysisRuntime,
      workerOptions?: { lockDuration?: number; stalledInterval?: number; maxStalledCount?: number },
    ) {
      await Promise.all(workers.map((worker) => worker?.close()));
      workers.length = 0;
      const worker = createTicketAnalysisWorker({
        database: database.db,
        redisUrl: testRedisUrl,
        businessWritesAllowed: true,
        runtime,
        workerOptions: workerOptions ?? { lockDuration: 500, stalledInterval: 250 },
      });
      if (!worker) throw new Error('Worker failed to start');
      workers.push(worker);
      await worker.waitUntilReady();
      return worker;
    }

    async function enqueue(ticketId: string, submissionId: string) {
      return queue.add(ticketAnalysisJobName, { ticketId, submissionId }, { jobId: submissionId });
    }

    async function waitForStatus(submissionId: string, done: (status: string) => boolean) {
      const deadline = Date.now() + 12_000;
      while (Date.now() < deadline) {
        const [analysis] = await database.db
          .select({ status: ticketAnalysis.status })
          .from(ticketAnalysis)
          .where(eq(ticketAnalysis.id, submissionId))
          .limit(1);
        if (analysis && done(analysis.status)) return analysis.status;
        await new Promise((resolve) => setTimeout(resolve, 75));
      }
      const [analysis] = await database.db
        .select({ status: ticketAnalysis.status })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, submissionId))
        .limit(1);
      throw new Error(
        `Analysis did not finish; current status is ${analysis?.status ?? 'missing'}`,
      );
    }

    async function waitForJobState(jobId: string, state: string) {
      const deadline = Date.now() + 12_000;
      while (Date.now() < deadline) {
        const job = await queue.getJob(jobId);
        if (job && (await job.getState()) === state) return;
        await new Promise((resolve) => setTimeout(resolve, 75));
      }
      const job = await queue.getJob(jobId);
      throw new Error(
        `Job did not reach ${state}; current state is ${job ? await job.getState() : 'missing'}`,
      );
    }

    function waitForChildOutput(child: ChildProcess, marker: string) {
      return new Promise<void>((resolve, reject) => {
        let output = '';
        let settled = false;
        const finish = (handler: () => void) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          child.stdout?.removeAllListeners('data');
          child.stderr?.removeAllListeners('data');
          child.removeAllListeners('error');
          child.removeAllListeners('exit');
          handler();
        };
        const timer = setTimeout(
          () =>
            finish(() => reject(new Error(`Worker process did not print ${marker}: ${output}`))),
          10_000,
        );
        child.stdout?.on('data', (chunk: Buffer) => {
          output += chunk.toString();
          if (output.includes(marker)) {
            finish(resolve);
          }
        });
        child.stderr?.on('data', (chunk: Buffer) => {
          output += chunk.toString();
        });
        child.once('error', (error) => {
          finish(() => reject(error));
        });
        child.once('exit', (code, signal) => {
          if (!output.includes(marker)) {
            finish(() =>
              reject(
                new Error(`Worker process exited (${code ?? signal}) before ${marker}: ${output}`),
              ),
            );
          }
        });
      });
    }

    async function waitForChildExit(
      child: ChildProcess,
      signal: NodeJS.Signals = 'SIGKILL',
    ): Promise<void> {
      if (child.exitCode !== null || child.signalCode !== null) return;
      await new Promise<void>((resolve, reject) => {
        const onExit = () => {
          cleanup();
          resolve();
        };
        const onError = (error: Error) => {
          cleanup();
          reject(error);
        };
        const cleanup = () => {
          child.removeListener('exit', onExit);
          child.removeListener('error', onError);
        };
        child.once('exit', onExit);
        child.once('error', onError);
        child.kill(signal);
      });
    }

    it('runs a real Redis job, stores validated output, scopes detail, and leaves activity clocks unchanged', async () => {
      const fixture = await createPendingTicket('success');
      const inputs: Array<{ subject: string; description: string }> = [];
      await startWorker(
        successRuntime({
          basicFn: async (input) => {
            inputs.push(input);
            return basicResult;
          },
        }),
      );
      await enqueue(fixture.ticketId, fixture.submissionId);

      await expect(
        waitForStatus(fixture.submissionId, (status) => status === 'completed'),
      ).resolves.toBe('completed');
      expect(inputs).toEqual([
        {
          subject: '导出日期筛选失败 success',
          description: '点击日期筛选后，账单导出一直返回错误。',
        },
      ]);
      const [createdTicket] = await database.db
        .select({
          category: ticket.category,
          priority: ticket.priority,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, fixture.ticketId));
      expect(createdTicket).toEqual({
        category: 'technical',
        priority: 'high',
        customerUpdatedAt: new Date('2026-11-01T10:00:00.000Z'),
        supportUpdatedAt: new Date('2026-11-01T10:00:00.000Z'),
      });
      const staffDetail = await readTicketDetail(database.db, fixture.ticketId, fixture.agent);
      expect(staffDetail?.detail.viewerRole).toBe('agent');
      if (staffDetail?.detail.viewerRole === 'agent') {
        expect(staffDetail.detail.analysis).toMatchObject({
          status: 'completed',
          basic: {
            status: 'completed',
            category: 'technical',
            priority: 'high',
            summary: basicResult.summary,
          },
          reply: { status: 'ready', suggestedReply },
        });
      }
      const customer: CurrentUser = {
        id: fixture.customerId,
        name: 'Ticket 10 Customer success',
        email: `ticket-10-customer-${suffix}-success@example.test`,
        role: 'customer',
        status: 'active',
      };
      const customerDetail = await readTicketDetail(database.db, fixture.ticketId, customer);
      expect(customerDetail?.detail.viewerRole).toBe('customer');
      if (customerDetail?.detail.viewerRole === 'customer') {
        expect(customerDetail.detail).not.toHaveProperty('analysis');
      }
    });

    it('uses native BullMQ attempts with a fixed three-second retry and bounded retention', () => {
      expect(ticketAnalysisJobDefaults).toEqual({
        attempts: 2,
        backoff: { type: 'fixed', delay: 3000 },
        removeOnComplete: { age: 604800, count: 500 },
        removeOnFail: { age: 1209600, count: 1000 },
      });
    });

    it('keeps first failures processing and succeeds on BullMQ’s second attempt', async () => {
      const fixture = await createPendingTicket('retry-success');
      let attempts = 0;
      let firstAttemptReturned: () => void = () => undefined;
      const firstAttempt = new Promise<void>((resolve) => {
        firstAttemptReturned = resolve;
      });
      await startWorker(
        successRuntime({
          basicFn: async () => {
            attempts += 1;
            if (attempts === 1) {
              firstAttemptReturned();
              throw new TicketAnalysisError('provider_unavailable');
            }
            return basicResult;
          },
        }),
      );
      await enqueue(fixture.ticketId, fixture.submissionId);
      await firstAttempt;
      const [firstFailureState] = await database.db
        .select({ status: ticketAnalysis.status, failureReason: ticketAnalysis.failureReason })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, fixture.submissionId));
      expect(firstFailureState).toEqual({ status: 'processing', failureReason: null });

      await expect(
        waitForStatus(fixture.submissionId, (status) => status === 'completed'),
      ).resolves.toBe('completed');
      expect(attempts).toBe(2);
    });

    it('records only a sanitized failure reason after the final BullMQ attempt', async () => {
      const fixture = await createPendingTicket('retry-failed');
      let attempts = 0;
      await startWorker(
        successRuntime({
          basicFn: async () => {
            attempts += 1;
            throw new TicketAnalysisError('timed_out');
          },
        }),
      );
      await enqueue(fixture.ticketId, fixture.submissionId);

      await expect(
        waitForStatus(fixture.submissionId, (status) => status === 'failed'),
      ).resolves.toBe('failed');
      expect(attempts).toBe(2);
      const [analysis] = await database.db
        .select({
          status: ticketAnalysis.status,
          failureReason: ticketAnalysis.failureReason,
          category: ticketAnalysis.category,
          summary: ticketAnalysis.summary,
        })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, fixture.submissionId));
      expect(analysis).toEqual({
        status: 'failed',
        failureReason: 'timed_out',
        category: null,
        summary: null,
      });
    });

    it('rechecks independent manual field confirmations at atomic result persistence', async () => {
      const fixture = await createPendingTicket('manual-fields');
      const started = deferred<void>();
      const release = deferred<typeof basicResult>();
      await startWorker(
        successRuntime({
          basicFn: async () => {
            started.resolve();
            return release.promise;
          },
        }),
      );
      await enqueue(fixture.ticketId, fixture.submissionId);
      await started.promise;

      const manualUpdate = await updateTicketFields(
        database.db,
        fixture.ticketId,
        fixture.agent,
        { category: 'billing' },
        true,
      );
      expect(manualUpdate.status).toBe('updated');
      if (manualUpdate.status !== 'updated') throw new Error('Manual field fixture did not update');
      const clocksAfterManualChange = await database.db
        .select({
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, fixture.ticketId));

      release.resolve(basicResult);
      await expect(
        waitForStatus(fixture.submissionId, (status) => status === 'completed'),
      ).resolves.toBe('completed');
      const [updatedTicket] = await database.db
        .select({
          category: ticket.category,
          priority: ticket.priority,
          categoryManuallyConfirmed: ticket.categoryManuallyConfirmed,
          priorityManuallyConfirmed: ticket.priorityManuallyConfirmed,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, fixture.ticketId));
      expect(updatedTicket).toMatchObject({
        category: 'billing',
        priority: 'high',
        categoryManuallyConfirmed: true,
        priorityManuallyConfirmed: false,
        customerUpdatedAt: clocksAfterManualChange[0]?.customerUpdatedAt,
        supportUpdatedAt: clocksAfterManualChange[0]?.supportUpdatedAt,
      });
    });

    it('retains analysis after closure without changing Closed ticket fields or clocks', async () => {
      const fixture = await createPendingTicket('closed-during-analysis');
      const started = deferred<void>();
      const release = deferred<typeof basicResult>();
      await startWorker(
        successRuntime({
          basicFn: async () => {
            started.resolve();
            return release.promise;
          },
        }),
      );
      await enqueue(fixture.ticketId, fixture.submissionId);
      await started.promise;

      await database.db
        .update(ticket)
        .set({ status: 'resolved' })
        .where(eq(ticket.id, fixture.ticketId));
      const closed = await closeResolvedTicket(database.db, fixture.ticketId, fixture.customer);
      expect(closed.status).toBe('changed');
      const [closedTicket] = await database.db
        .select({
          status: ticket.status,
          category: ticket.category,
          priority: ticket.priority,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, fixture.ticketId));

      release.resolve(basicResult);
      await expect(
        waitForStatus(fixture.submissionId, (status) => status === 'completed'),
      ).resolves.toBe('completed');
      const [finalTicket] = await database.db
        .select({
          status: ticket.status,
          category: ticket.category,
          priority: ticket.priority,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, fixture.ticketId));
      expect(closedTicket?.status).toBe('closed');
      expect(finalTicket).toEqual(closedTicket);
      const [analysis] = await database.db
        .select({ status: ticketAnalysis.status, summary: ticketAnalysis.summary })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, fixture.submissionId));
      expect(analysis).toEqual({ status: 'completed', summary: basicResult.summary });
    });

    it('scopes completed analysis to the current Assignee after reassignment', async () => {
      const fixture = await createPendingTicket('reassigned');
      const started = deferred<void>();
      const release = deferred<typeof basicResult>();
      await startWorker(
        successRuntime({
          basicFn: async () => {
            started.resolve();
            return release.promise;
          },
        }),
      );
      await enqueue(fixture.ticketId, fixture.submissionId);
      await started.promise;

      const reassignment = await updateTicketAssignee(
        database.db,
        fixture.ticketId,
        fixture.admin,
        { assigneeId: fixture.otherAgent.id },
        true,
      );
      expect(reassignment.status).toBe('updated');
      const [afterReassignment] = await database.db
        .select({ supportUpdatedAt: ticket.supportUpdatedAt })
        .from(ticket)
        .where(eq(ticket.id, fixture.ticketId));

      release.resolve(basicResult);
      await expect(
        waitForStatus(fixture.submissionId, (status) => status === 'completed'),
      ).resolves.toBe('completed');
      const [afterAnalysis] = await database.db
        .select({ supportUpdatedAt: ticket.supportUpdatedAt })
        .from(ticket)
        .where(eq(ticket.id, fixture.ticketId));
      expect(afterAnalysis?.supportUpdatedAt).toEqual(afterReassignment?.supportUpdatedAt);
      await expect(
        readTicketDetail(database.db, fixture.ticketId, fixture.agent),
      ).resolves.toBeNull();
      const currentAssigneeDetail = await readTicketDetail(
        database.db,
        fixture.ticketId,
        fixture.otherAgent,
      );
      expect(currentAssigneeDetail?.detail.viewerRole).toBe('agent');
      if (currentAssigneeDetail?.detail.viewerRole === 'agent') {
        expect(currentAssigneeDetail.detail.analysis?.status).toBe('completed');
      }
    });

    it('ignores superseded and duplicate completion jobs', async () => {
      const fixture = await createPendingTicket('idempotency');
      const [latestAnalysis] = await database.db
        .insert(ticketAnalysis)
        .values({
          ticketId: fixture.ticketId,
          status: 'pending',
          createdAt: new Date('2026-11-01T10:00:01.000Z'),
        })
        .returning({ id: ticketAnalysis.id });
      if (!latestAnalysis) throw new Error('Latest submission fixture was not created');
      let calls = 0;
      await startWorker(
        createTicketAnalysisTestRuntime({
          basicFn: async () => {
            calls += 1;
            return basicResult;
          },
          reply: { outcome: 'supported', suggestedReply },
        }),
      );

      await enqueue(fixture.ticketId, fixture.submissionId);
      await waitForJobState(fixture.submissionId, 'completed');
      expect(calls).toBe(0);
      const [superseded] = await database.db
        .select({ status: ticketAnalysis.status })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, fixture.submissionId));
      expect(superseded?.status).toBe('pending');

      await enqueue(fixture.ticketId, latestAnalysis.id);
      await expect(
        waitForStatus(latestAnalysis.id, (status) => status === 'completed'),
      ).resolves.toBe('completed');
      await queue.add(
        ticketAnalysisJobName,
        { ticketId: fixture.ticketId, submissionId: latestAnalysis.id },
        { jobId: `${latestAnalysis.id}-duplicate` },
      );
      await waitForJobState(`${latestAnalysis.id}-duplicate`, 'completed');
      expect(calls).toBe(1);
      const [finalAnalysis] = await database.db
        .select({ status: ticketAnalysis.status, summary: ticketAnalysis.summary })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, latestAnalysis.id));
      expect(finalAnalysis).toEqual({ status: 'completed', summary: basicResult.summary });
    });

    it('does not enqueue or execute analysis from a read-only Worker', async () => {
      await Promise.all(workers.map((worker) => worker?.close()));
      workers.length = 0;
      const fixture = await createPendingTicket('readonly-worker');
      const runtime = createTicketAnalysisTestRuntime({
        basicFn: async () => {
          throw new Error('read-only Worker must not call the analyzer');
        },
      });
      expect(
        createTicketAnalysisWorker({
          database: database.db,
          redisUrl: 'not a Redis URL',
          businessWritesAllowed: false,
          runtime,
        }),
      ).toBeNull();

      const processorWorker = new Worker<TicketAnalysisJobData, void, typeof ticketAnalysisJobName>(
        ticketAnalysisQueueName,
        createTicketAnalysisProcessor({
          database: database.db,
          businessWritesAllowed: false,
          runtime,
        }),
        {
          connection: redisConnectionOptions(testRedisUrl),
          concurrency: 2,
          lockDuration: 500,
          stalledInterval: 250,
        },
      );
      workers.push(processorWorker);
      await processorWorker.waitUntilReady();
      await enqueue(fixture.ticketId, fixture.submissionId);
      await waitForJobState(fixture.submissionId, 'completed');

      const [analysis] = await database.db
        .select({ status: ticketAnalysis.status })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, fixture.submissionId));
      expect(analysis?.status).toBe('pending');
    });

    it('recovers an active job through BullMQ native stalled-job handling', async () => {
      await Promise.all(workers.map((worker) => worker?.close()));
      workers.length = 0;
      const fixture = await createPendingTicket('stalled-recovery');
      const databasePath = pathToFileURL(
        resolve(process.cwd(), '../../packages/db/dist/index.js'),
      ).href;
      const workerPath = pathToFileURL(resolve(process.cwd(), 'dist/analysis/worker.js')).href;
      const childSource = [
        `import { createDbClient } from ${JSON.stringify(databasePath)};`,
        `import { createTicketAnalysisWorker } from ${JSON.stringify(workerPath)};`,
        'const database = createDbClient(process.env.TEST_DATABASE_URL);',
        'const worker = createTicketAnalysisWorker({',
        '  database: database.db,',
        `  redisUrl: process.env.TEST_REDIS_URL ?? ${JSON.stringify(testRedisUrl)},`,
        '  businessWritesAllowed: true,',
        '  runtime: {',
        '    loadAnalysisProvider: async () => ({',
        '      analyzeBasic: async () => { process.stdout.write("ANALYZER_STARTED\\n"); return new Promise(() => {}); },',
        "      analyzeReply: async () => ({ outcome: 'supported', suggestedReply: 'recovered' }),",
        '    }),',
        '    loadRetrievalContext: async () => ({',
        "      activationId: '00000000-0000-4000-8000-000000000003',",
        '      embedTicketInput: async () => Array.from({ length: 1024 }, () => 0),',
        "      retrievePublicChunks: async () => [{ content: 'kb', sectionContext: 'Help', distance: 0 }],",
        '    }),',
        '  },',
        '  workerOptions: { lockDuration: 500, stalledInterval: 250 },',
        '});',
        'worker.on("error", () => {});',
        'await worker.waitUntilReady();',
        'process.stdout.write("WORKER_READY\\n");',
      ].join('\n');
      const child = spawn(process.execPath, ['--input-type=module', '--eval', childSource], {
        cwd: process.cwd(),
        env: { ...process.env, TEST_REDIS_URL: testRedisUrl },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      try {
        await waitForChildOutput(child, 'WORKER_READY');
        const analyzing = waitForChildOutput(child, 'ANALYZER_STARTED');
        await enqueue(fixture.ticketId, fixture.submissionId);
        await analyzing;
        await waitForChildExit(child);

        let recoveredCalls = 0;
        const recoveredWorker = await startWorker(
          createTicketAnalysisTestRuntime({
            basicFn: async () => {
              recoveredCalls += 1;
              return basicResult;
            },
            reply: { outcome: 'supported', suggestedReply },
          }),
          {
            lockDuration: 500,
            stalledInterval: 250,
          },
        );
        const workerEvents: string[] = [];
        recoveredWorker.on('stalled', (jobId) => workerEvents.push(`stalled:${jobId}`));
        recoveredWorker.on('active', (job) => workerEvents.push(`active:${job.id}`));
        try {
          await expect(
            waitForStatus(fixture.submissionId, (status) => status === 'completed'),
          ).resolves.toBe('completed');
        } catch (error) {
          const stalledJob = await queue.getJob(fixture.submissionId);
          throw new Error(
            `${String(error)}; state=${stalledJob ? await stalledJob.getState() : 'missing'}; attempts=${stalledJob?.attemptsMade ?? 'missing'}; calls=${recoveredCalls}; options=${JSON.stringify(recoveredWorker.opts)}; events=${workerEvents.join(',')}`,
          );
        }
        await waitForJobState(fixture.submissionId, 'completed');
        const [analysis] = await database.db
          .select({ status: ticketAnalysis.status, summary: ticketAnalysis.summary })
          .from(ticketAnalysis)
          .where(eq(ticketAnalysis.id, fixture.submissionId));
        expect(analysis).toEqual({ status: 'completed', summary: basicResult.summary });
      } finally {
        await waitForChildExit(child);
      }
    }, 15_000);

    it('reports child Worker startup failure without hanging past the bounded wait', async () => {
      const child = spawn(
        process.execPath,
        ['--input-type=module', '--eval', "console.error('STARTUP_FAIL'); process.exit(2);"],
        { stdio: ['ignore', 'pipe', 'pipe'] },
      );
      try {
        await expect(waitForChildOutput(child, 'WORKER_READY')).rejects.toThrow(/exited/);
      } finally {
        await waitForChildExit(child);
      }
    });
  });
}
