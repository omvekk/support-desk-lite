import type { TicketAnalysisFailure } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket, ticketAnalysis, ticketMessage } from '@repo/db';
import { type Job, Worker, type WorkerOptions } from 'bullmq';
import { and, asc, desc, eq } from 'drizzle-orm';
import {
  TicketAnalysisError,
  type TicketAnalysisInput,
  type TicketAnalysisOutput,
  ticketAnalysisOutputSchema,
} from './analyzer.js';
import {
  redisConnectionOptions,
  type TicketAnalysisJobData,
  ticketAnalysisJobName,
  ticketAnalysisQueueName,
} from './queue.js';

export type TicketAnalyzer = (input: TicketAnalysisInput) => Promise<TicketAnalysisOutput>;

function failureReason(error: unknown): TicketAnalysisFailure {
  if (error instanceof TicketAnalysisError) return error.failureReason;
  if (error instanceof Error && /timeout|timed out|abort/i.test(`${error.name} ${error.message}`)) {
    return 'timed_out';
  }
  if (error instanceof Error && error.name === 'ZodError') return 'invalid_response';
  return 'provider_unavailable';
}

async function latestSubmissionId(
  transaction: Parameters<Parameters<DatabaseClient['db']['transaction']>[0]>[0],
  ticketId: string,
) {
  const [latest] = await transaction
    .select({ id: ticketAnalysis.id })
    .from(ticketAnalysis)
    .where(eq(ticketAnalysis.ticketId, ticketId))
    .orderBy(desc(ticketAnalysis.createdAt), desc(ticketAnalysis.id))
    .limit(1);
  return latest?.id;
}

async function processTicketAnalysis(
  database: DatabaseClient['db'],
  job: Job<TicketAnalysisJobData, void, typeof ticketAnalysisJobName>,
  businessWritesAllowed: boolean,
  analyze: TicketAnalyzer,
) {
  if (!businessWritesAllowed || job.name !== ticketAnalysisJobName) return;

  const { ticketId, submissionId } = job.data;
  const input = await database.transaction(async (transaction) => {
    const [ticketRecord] = await transaction
      .select({ id: ticket.id, subject: ticket.subject })
      .from(ticket)
      .where(eq(ticket.id, ticketId))
      .for('update')
      .limit(1);
    if (!ticketRecord) return null;

    const [analysis] = await transaction
      .select({ id: ticketAnalysis.id, status: ticketAnalysis.status })
      .from(ticketAnalysis)
      .where(and(eq(ticketAnalysis.id, submissionId), eq(ticketAnalysis.ticketId, ticketId)))
      .for('update')
      .limit(1);
    if (
      !analysis ||
      analysis.status === 'completed' ||
      analysis.status === 'failed' ||
      (await latestSubmissionId(transaction, ticketId)) !== submissionId
    ) {
      return null;
    }

    if (analysis.status === 'pending') {
      await transaction
        .update(ticketAnalysis)
        .set({ status: 'processing', startedAt: new Date() })
        .where(and(eq(ticketAnalysis.id, submissionId), eq(ticketAnalysis.status, 'pending')));
    }

    const [initialDescription] = await transaction
      .select({ body: ticketMessage.body })
      .from(ticketMessage)
      .where(and(eq(ticketMessage.ticketId, ticketId), eq(ticketMessage.visibility, 'public')))
      .orderBy(asc(ticketMessage.createdAt), asc(ticketMessage.id))
      .limit(1);
    if (!initialDescription) return null;

    return { subject: ticketRecord.subject, description: initialDescription.body };
  });
  if (!input) return;

  let output: TicketAnalysisOutput;
  try {
    output = ticketAnalysisOutputSchema.parse(await analyze(input));
  } catch (error) {
    const reason = failureReason(error);
    const attempts = job.opts.attempts ?? 1;
    if (job.attemptsMade + 1 >= attempts) {
      await database.transaction(async (transaction) => {
        await transaction
          .select({ id: ticket.id })
          .from(ticket)
          .where(eq(ticket.id, ticketId))
          .for('update');
        const [analysis] = await transaction
          .select({ id: ticketAnalysis.id, status: ticketAnalysis.status })
          .from(ticketAnalysis)
          .where(and(eq(ticketAnalysis.id, submissionId), eq(ticketAnalysis.ticketId, ticketId)))
          .for('update')
          .limit(1);
        if (analysis?.status !== 'processing') return;
        if ((await latestSubmissionId(transaction, ticketId)) !== submissionId) return;
        await transaction
          .update(ticketAnalysis)
          .set({ status: 'failed', failureReason: reason, finishedAt: new Date() })
          .where(and(eq(ticketAnalysis.id, submissionId), eq(ticketAnalysis.status, 'processing')));
      });
    }
    throw new Error('Ticket analysis attempt failed');
  }

  await database.transaction(async (transaction) => {
    const [ticketRecord] = await transaction
      .select({
        id: ticket.id,
        status: ticket.status,
        categoryManuallyConfirmed: ticket.categoryManuallyConfirmed,
        priorityManuallyConfirmed: ticket.priorityManuallyConfirmed,
      })
      .from(ticket)
      .where(eq(ticket.id, ticketId))
      .for('update')
      .limit(1);
    if (!ticketRecord) return;

    const [analysis] = await transaction
      .select({ id: ticketAnalysis.id, status: ticketAnalysis.status })
      .from(ticketAnalysis)
      .where(and(eq(ticketAnalysis.id, submissionId), eq(ticketAnalysis.ticketId, ticketId)))
      .for('update')
      .limit(1);
    if (
      analysis?.status !== 'processing' ||
      (await latestSubmissionId(transaction, ticketId)) !== submissionId
    ) {
      return;
    }

    const finishedAt = new Date();
    await transaction
      .update(ticketAnalysis)
      .set({
        category: output.category,
        priority: output.priority,
        summary: output.summary,
        suggestedReply: output.suggestedReply,
        status: 'completed',
        failureReason: null,
        replyFailureReason: null,
        replyStatus: 'ready',
        basicCompletedAt: finishedAt,
        finishedAt,
      })
      .where(and(eq(ticketAnalysis.id, submissionId), eq(ticketAnalysis.status, 'processing')));

    if (ticketRecord.status !== 'closed') {
      await transaction
        .update(ticket)
        .set({
          ...(ticketRecord.categoryManuallyConfirmed ? {} : { category: output.category }),
          ...(ticketRecord.priorityManuallyConfirmed ? {} : { priority: output.priority }),
        })
        .where(eq(ticket.id, ticketId));
    }
  });
}

export function createTicketAnalysisProcessor(options: {
  database: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  analyze: TicketAnalyzer;
}) {
  return (job: Job<TicketAnalysisJobData, void, typeof ticketAnalysisJobName>) =>
    processTicketAnalysis(options.database, job, options.businessWritesAllowed, options.analyze);
}

export function createTicketAnalysisWorker(options: {
  database: DatabaseClient['db'];
  redisUrl: string;
  businessWritesAllowed: boolean;
  analyze: TicketAnalyzer;
  workerOptions?: Pick<WorkerOptions, 'lockDuration' | 'stalledInterval' | 'maxStalledCount'>;
}) {
  if (!options.businessWritesAllowed) return null;
  return new Worker<TicketAnalysisJobData, void, typeof ticketAnalysisJobName>(
    ticketAnalysisQueueName,
    createTicketAnalysisProcessor(options),
    {
      connection: redisConnectionOptions(options.redisUrl),
      concurrency: 2,
      ...options.workerOptions,
    },
  );
}
