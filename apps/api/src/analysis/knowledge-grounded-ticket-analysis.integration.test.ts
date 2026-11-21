import type { CurrentUser } from '@repo/contracts';
import { createDbClient, ticket, ticketAnalysis, ticketMessage, user } from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import {
  readIsolatedTestDatabaseUrl,
  readIsolatedTestRedisUrl,
} from '../testing/isolated-test-env.js';
import { readTicketDetail } from '../tickets/read-ticket.js';
import { TicketAnalysisError } from './analyzer.js';
import { createTicketAnalysisQueue, ticketAnalysisJobName } from './queue.js';
import { createTicketAnalysisTestRuntime } from './ticket-analysis-test-runtime.js';
import { createTicketAnalysisWorker } from './worker.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const testRedisUrl = readIsolatedTestRedisUrl(process.env.TEST_REDIS_URL);

const basicResult = {
  category: 'technical' as const,
  priority: 'high' as const,
  summary: '导出在筛选日期时失败。',
};
const groundedReply = '根据公开知识库，请在设置中执行导出重置。';

if (!testDatabaseUrl || !testRedisUrl) {
  describe.skip('knowledge-grounded ticket analysis integration', () => {});
} else {
  describe('knowledge-grounded ticket analysis integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const queue = createTicketAnalysisQueue(testRedisUrl);
    const suffix = crypto.randomUUID();
    const userIds: string[] = [];
    const ticketIds: string[] = [];

    afterAll(async () => {
      await queue.close();
      await database.db.delete(ticket).where(inArray(ticket.id, ticketIds));
      await database.db.delete(user).where(inArray(user.id, userIds));
      await database.pool.end();
    });

    async function createPendingTicket(label: string) {
      const customerId = `kb09-customer-${suffix}-${label}`;
      const agentId = `kb09-agent-${suffix}-${label}`;
      userIds.push(customerId, agentId);
      await database.db.insert(user).values([
        {
          id: customerId,
          name: `KB09 Customer ${label}`,
          email: `kb09-customer-${suffix}-${label}@example.test`,
          role: 'customer',
          status: 'active',
          emailVerified: true,
        },
        {
          id: agentId,
          name: `KB09 Agent ${label}`,
          email: `kb09-agent-${suffix}-${label}@example.test`,
          role: 'agent',
          status: 'active',
          emailVerified: true,
        },
      ]);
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
      const agent: CurrentUser = {
        id: agentId,
        name: `KB09 Agent ${label}`,
        email: `kb09-agent-${suffix}-${label}@example.test`,
        role: 'agent',
        status: 'active',
      };
      return { ticketId: createdTicket.id, submissionId: analysis.id, agent };
    }

    async function waitForTerminal(
      submissionId: string,
      predicate: (row: { status: string; replyStatus: string }) => boolean,
    ) {
      const deadline = Date.now() + 12_000;
      while (Date.now() < deadline) {
        const [row] = await database.db
          .select({ status: ticketAnalysis.status, replyStatus: ticketAnalysis.replyStatus })
          .from(ticketAnalysis)
          .where(eq(ticketAnalysis.id, submissionId));
        if (row && predicate(row)) return row;
        await new Promise((resolve) => setTimeout(resolve, 75));
      }
      throw new Error(`Analysis did not reach expected terminal state for ${submissionId}`);
    }

    async function runWithRuntime(
      fixture: Awaited<ReturnType<typeof createPendingTicket>>,
      runtime: ReturnType<typeof createTicketAnalysisTestRuntime>,
    ) {
      const worker = createTicketAnalysisWorker({
        database: database.db,
        redisUrl: testRedisUrl,
        businessWritesAllowed: true,
        runtime,
        workerOptions: { lockDuration: 500, stalledInterval: 250 },
      });
      if (!worker) throw new Error('Worker failed to start');
      await worker.waitUntilReady();
      await queue.add(
        ticketAnalysisJobName,
        { ticketId: fixture.ticketId, submissionId: fixture.submissionId },
        { jobId: fixture.submissionId },
      );
      return worker;
    }

    it('completes with a ready grounded reply when retrieval and reply generation succeed', async () => {
      const fixture = await createPendingTicket('grounded');
      const worker = await runWithRuntime(
        fixture,
        createTicketAnalysisTestRuntime({
          basic: basicResult,
          reply: { outcome: 'supported', suggestedReply: groundedReply },
        }),
      );
      await waitForTerminal(fixture.submissionId, (row) => row.status === 'completed');
      const detail = await readTicketDetail(database.db, fixture.ticketId, fixture.agent);
      if (detail?.detail.viewerRole === 'agent') {
        expect(detail.detail.analysis).toMatchObject({
          status: 'completed',
          basic: { status: 'completed', summary: basicResult.summary },
          reply: { status: 'ready', suggestedReply: groundedReply },
        });
      }
      await worker.close();
    });

    it('completes normally with insufficient knowledge when retrieval returns nothing', async () => {
      const fixture = await createPendingTicket('insufficient');
      const worker = await runWithRuntime(
        fixture,
        createTicketAnalysisTestRuntime({
          basic: basicResult,
          chunks: [],
        }),
      );
      await waitForTerminal(
        fixture.submissionId,
        (row) => row.status === 'completed' && row.replyStatus === 'insufficient_knowledge',
      );
      const [row] = await database.db
        .select({
          status: ticketAnalysis.status,
          replyStatus: ticketAnalysis.replyStatus,
          suggestedReply: ticketAnalysis.suggestedReply,
          summary: ticketAnalysis.summary,
        })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, fixture.submissionId));
      expect(row).toMatchObject({
        status: 'completed',
        replyStatus: 'insufficient_knowledge',
        suggestedReply: null,
        summary: basicResult.summary,
      });
      await worker.close();
    });

    it('treats a missing active embedding activation as a technical reply failure', async () => {
      const fixture = await createPendingTicket('no-embedding-context');
      const worker = await runWithRuntime(
        fixture,
        createTicketAnalysisTestRuntime({
          basic: basicResult,
          retrievalContext: null,
        }),
      );
      await waitForTerminal(
        fixture.submissionId,
        (row) => row.status === 'failed' && row.replyStatus === 'failed',
      );
      const [row] = await database.db
        .select({
          status: ticketAnalysis.status,
          failureReason: ticketAnalysis.failureReason,
          replyFailureReason: ticketAnalysis.replyFailureReason,
          summary: ticketAnalysis.summary,
          basicCompletedAt: ticketAnalysis.basicCompletedAt,
        })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, fixture.submissionId));
      expect(row?.summary).toBe(basicResult.summary);
      expect(row?.basicCompletedAt).not.toBeNull();
      expect(row?.failureReason).toBeNull();
      expect(row?.replyFailureReason).toBe('provider_unavailable');
      await worker.close();
    });

    it('retains basic output when reply generation fails on the final attempt', async () => {
      const fixture = await createPendingTicket('reply-failed');
      let replyCalls = 0;
      const worker = await runWithRuntime(
        fixture,
        createTicketAnalysisTestRuntime({
          basic: basicResult,
          replyFn: async () => {
            replyCalls += 1;
            throw new TicketAnalysisError('provider_unavailable');
          },
        }),
      );
      await waitForTerminal(
        fixture.submissionId,
        (row) => row.status === 'failed' && row.replyStatus === 'failed',
      );
      expect(replyCalls).toBe(2);
      const [row] = await database.db
        .select({
          status: ticketAnalysis.status,
          failureReason: ticketAnalysis.failureReason,
          replyFailureReason: ticketAnalysis.replyFailureReason,
          summary: ticketAnalysis.summary,
          basicCompletedAt: ticketAnalysis.basicCompletedAt,
        })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, fixture.submissionId));
      expect(row?.summary).toBe(basicResult.summary);
      expect(row?.basicCompletedAt).not.toBeNull();
      expect(row?.failureReason).toBeNull();
      expect(row?.replyFailureReason).toBe('provider_unavailable');
      await worker.close();
    });

    it('reuses saved basic output and only reruns reply when basic was copied on resubmission', async () => {
      const fixture = await createPendingTicket('basic-reuse');
      const basicAt = new Date('2026-11-01T10:05:00.000Z');
      await database.db
        .update(ticketAnalysis)
        .set({
          status: 'pending',
          category: basicResult.category,
          priority: basicResult.priority,
          summary: basicResult.summary,
          basicCompletedAt: basicAt,
          replyStatus: 'not_started',
          suggestedReply: null,
        })
        .where(eq(ticketAnalysis.id, fixture.submissionId));

      let basicCalls = 0;
      let replyCalls = 0;
      const worker = await runWithRuntime(
        fixture,
        createTicketAnalysisTestRuntime({
          basicFn: async () => {
            basicCalls += 1;
            return basicResult;
          },
          replyFn: async () => {
            replyCalls += 1;
            return { outcome: 'supported', suggestedReply: groundedReply };
          },
        }),
      );
      await waitForTerminal(fixture.submissionId, (row) => row.status === 'completed');
      expect(basicCalls).toBe(0);
      expect(replyCalls).toBe(1);
      await worker.close();
    });

    it('uses chunks retrieved at attempt time without revalidating article state after retrieval', async () => {
      const fixture = await createPendingTicket('stale-chunk');
      const staleChunkContent = 'Stale chunk text used for this attempt only.';
      const worker = await runWithRuntime(
        fixture,
        createTicketAnalysisTestRuntime({
          basic: basicResult,
          chunks: [
            {
              content: staleChunkContent,
              sectionContext: 'Export help',
              distance: 0.1,
            },
          ],
          replyFn: async ({ chunks }) => ({
            outcome: 'supported',
            suggestedReply: chunks[0]?.content ?? 'missing',
          }),
        }),
      );
      await waitForTerminal(fixture.submissionId, (row) => row.status === 'completed');
      const [row] = await database.db
        .select({ suggestedReply: ticketAnalysis.suggestedReply })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, fixture.submissionId));
      expect(row?.suggestedReply).toBe(staleChunkContent);
      await worker.close();
    });
  });
}
