import type { TicketAnalysisFailure } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket, ticketAnalysis, ticketMessage } from '@repo/db';
import { type Job, Worker, type WorkerOptions } from 'bullmq';
import { and, asc, desc, eq } from 'drizzle-orm';
import { redisConnectionOptions } from '../config/redis-connection.js';
import {
  buildTicketRetrievalQueryText,
  type RetrievedPublicKnowledgeChunk,
  retrieveEligiblePublicKnowledgeChunks,
} from '../knowledge/retrieve-public-knowledge-chunks.js';
import type { ActiveEmbeddingContext } from '../providers/embedding-context.js';
import type { AnalysisProviderResolver } from '../providers/resolve-analysis-provider.js';
import {
  createTicketBasicAnalyzer,
  createTicketReplyAnalyzer,
  TicketAnalysisError,
  type TicketBasicAnalysisOutput,
  type TicketBasicAnalyzer,
  type TicketReplyAnalyzer,
  ticketBasicAnalysisOutputSchema,
  ticketReplyAnalysisOutputSchema,
} from './analyzer.js';
import {
  type TicketAnalysisJobData,
  ticketAnalysisJobName,
  ticketAnalysisQueueName,
} from './queue.js';

export type TicketAnalysisProvider = {
  analyzeBasic: TicketBasicAnalyzer;
  analyzeReply: TicketReplyAnalyzer;
};

export type TicketAnalysisRetrievalContext = {
  activationId: string;
  embedTicketInput: (input: { subject: string; description: string }) => Promise<number[]>;
  retrievePublicChunks: (embedding: number[]) => Promise<RetrievedPublicKnowledgeChunk[]>;
};

export type TicketAnalysisRuntime = {
  /**
   * Loaded exactly once per processor invocation (each BullMQ attempt). The
   * same pair must serve both generation stages of that attempt.
   */
  loadAnalysisProvider: () => Promise<TicketAnalysisProvider | null>;
  /**
   * Captures one active Embedding configuration and activation for this reply
   * boundary. Query embedding and retrieval SQL must use the same activation;
   * the resolver is never consulted again during the attempt.
   */
  loadRetrievalContext: () => Promise<TicketAnalysisRetrievalContext | null>;
};

function failureReason(error: unknown): TicketAnalysisFailure {
  if (error instanceof TicketAnalysisError) return error.failureReason;
  if (error instanceof Error && /timeout|timed out|abort/i.test(`${error.name} ${error.message}`)) {
    return 'timed_out';
  }
  if (error instanceof Error && error.name === 'ZodError') return 'invalid_response';
  return 'provider_unavailable';
}

function basicIsSaved(row: {
  basicCompletedAt: Date | null;
  category: string | null;
  priority: string | null;
  summary: string | null;
}): boolean {
  return (
    row.basicCompletedAt !== null &&
    row.category !== null &&
    row.priority !== null &&
    typeof row.summary === 'string' &&
    row.summary.trim().length > 0
  );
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

async function markBasicFailed(
  database: DatabaseClient['db'],
  ticketId: string,
  submissionId: string,
  reason: TicketAnalysisFailure,
) {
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
      .set({
        status: 'failed',
        failureReason: reason,
        replyStatus: 'not_started',
        finishedAt: new Date(),
      })
      .where(and(eq(ticketAnalysis.id, submissionId), eq(ticketAnalysis.status, 'processing')));
  });
}

async function markReplyFailed(
  database: DatabaseClient['db'],
  ticketId: string,
  submissionId: string,
  reason: TicketAnalysisFailure,
) {
  await database.transaction(async (transaction) => {
    await transaction
      .select({ id: ticket.id })
      .from(ticket)
      .where(eq(ticket.id, ticketId))
      .for('update');
    const [analysis] = await transaction
      .select({
        id: ticketAnalysis.id,
        status: ticketAnalysis.status,
        basicCompletedAt: ticketAnalysis.basicCompletedAt,
      })
      .from(ticketAnalysis)
      .where(and(eq(ticketAnalysis.id, submissionId), eq(ticketAnalysis.ticketId, ticketId)))
      .for('update')
      .limit(1);
    if (analysis?.status !== 'processing' || analysis.basicCompletedAt === null) return;
    if ((await latestSubmissionId(transaction, ticketId)) !== submissionId) return;
    await transaction
      .update(ticketAnalysis)
      .set({
        status: 'failed',
        failureReason: null,
        replyFailureReason: reason,
        replyStatus: 'failed',
        finishedAt: new Date(),
      })
      .where(and(eq(ticketAnalysis.id, submissionId), eq(ticketAnalysis.status, 'processing')));
  });
}

async function persistBasicOutput(
  database: DatabaseClient['db'],
  ticketId: string,
  submissionId: string,
  output: TicketBasicAnalysisOutput,
) {
  const basicCompletedAt = new Date();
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

    await transaction
      .update(ticketAnalysis)
      .set({
        category: output.category,
        priority: output.priority,
        summary: output.summary,
        basicCompletedAt,
        replyStatus: 'processing',
        suggestedReply: null,
        replyFailureReason: null,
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

async function completeInsufficientKnowledge(
  database: DatabaseClient['db'],
  ticketId: string,
  submissionId: string,
) {
  const finishedAt = new Date();
  await database.transaction(async (transaction) => {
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
    await transaction
      .update(ticketAnalysis)
      .set({
        status: 'completed',
        suggestedReply: null,
        replyStatus: 'insufficient_knowledge',
        replyFailureReason: null,
        finishedAt,
      })
      .where(and(eq(ticketAnalysis.id, submissionId), eq(ticketAnalysis.status, 'processing')));
  });
}

async function completeReadyReply(
  database: DatabaseClient['db'],
  ticketId: string,
  submissionId: string,
  suggestedReply: string,
) {
  const finishedAt = new Date();
  await database.transaction(async (transaction) => {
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
    await transaction
      .update(ticketAnalysis)
      .set({
        status: 'completed',
        suggestedReply,
        replyStatus: 'ready',
        replyFailureReason: null,
        finishedAt,
      })
      .where(and(eq(ticketAnalysis.id, submissionId), eq(ticketAnalysis.status, 'processing')));
  });
}

export function createDefaultTicketAnalysisRuntime(options: {
  database: DatabaseClient;
  resolveAnalysisProvider: AnalysisProviderResolver;
  fetch: typeof fetch;
  loadActiveEmbeddingContext: () => Promise<ActiveEmbeddingContext | null>;
}): TicketAnalysisRuntime {
  return {
    loadAnalysisProvider: async () => {
      const provider = await options.resolveAnalysisProvider();
      if (!provider) return null;
      return {
        analyzeBasic: createTicketBasicAnalyzer({
          apiKey: provider.apiKey,
          baseURL: provider.baseURL,
          model: provider.model,
          fetch: options.fetch,
        }),
        analyzeReply: createTicketReplyAnalyzer({
          apiKey: provider.apiKey,
          baseURL: provider.baseURL,
          model: provider.model,
          fetch: options.fetch,
        }),
      };
    },
    loadRetrievalContext: async () => {
      const context = await options.loadActiveEmbeddingContext();
      if (!context) return null;
      return {
        activationId: context.activationId,
        embedTicketInput: async (input) => {
          const [embedding] = await context.embed([buildTicketRetrievalQueryText(input)]);
          if (!embedding) throw new TicketAnalysisError('invalid_response');
          return embedding;
        },
        retrievePublicChunks: (embedding) =>
          retrieveEligiblePublicKnowledgeChunks(options.database, context.activationId, embedding),
      };
    },
  };
}

async function processTicketAnalysis(
  database: DatabaseClient['db'],
  job: Job<TicketAnalysisJobData, void, typeof ticketAnalysisJobName>,
  businessWritesAllowed: boolean,
  runtime: TicketAnalysisRuntime,
) {
  if (!businessWritesAllowed || job.name !== ticketAnalysisJobName) return;

  const { ticketId, submissionId } = job.data;
  const prepared = await database.transaction(async (transaction) => {
    const [ticketRecord] = await transaction
      .select({ id: ticket.id, subject: ticket.subject })
      .from(ticket)
      .where(eq(ticket.id, ticketId))
      .for('update')
      .limit(1);
    if (!ticketRecord) return null;

    const [analysis] = await transaction
      .select({
        id: ticketAnalysis.id,
        status: ticketAnalysis.status,
        category: ticketAnalysis.category,
        priority: ticketAnalysis.priority,
        summary: ticketAnalysis.summary,
        basicCompletedAt: ticketAnalysis.basicCompletedAt,
      })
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
        .set({ status: 'processing', startedAt: new Date(), replyStatus: 'not_started' })
        .where(and(eq(ticketAnalysis.id, submissionId), eq(ticketAnalysis.status, 'pending')));
    }

    const [initialDescription] = await transaction
      .select({ body: ticketMessage.body })
      .from(ticketMessage)
      .where(and(eq(ticketMessage.ticketId, ticketId), eq(ticketMessage.visibility, 'public')))
      .orderBy(asc(ticketMessage.createdAt), asc(ticketMessage.id))
      .limit(1);
    if (!initialDescription) return null;

    return {
      input: { subject: ticketRecord.subject, description: initialDescription.body },
      savedBasic: basicIsSaved(analysis)
        ? {
            category: analysis.category as NonNullable<typeof analysis.category>,
            priority: analysis.priority as NonNullable<typeof analysis.priority>,
            summary: analysis.summary as string,
          }
        : null,
    };
  });
  if (!prepared) return;

  const { input, savedBasic } = prepared;
  const attempts = job.opts.attempts ?? 1;
  const isFinalAttempt = job.attemptsMade + 1 >= attempts;

  // Load once per processor invocation. Both stages use this same snapshot,
  // even if the Admin default changes while the attempt is running.
  let analysisProvider: TicketAnalysisProvider | null = null;
  try {
    analysisProvider = await runtime.loadAnalysisProvider();
  } catch {
    analysisProvider = null;
  }

  if (!savedBasic) {
    let basicOutput: TicketBasicAnalysisOutput;
    try {
      if (!analysisProvider) throw new TicketAnalysisError('provider_unavailable');
      basicOutput = ticketBasicAnalysisOutputSchema.parse(
        await analysisProvider.analyzeBasic(input),
      );
    } catch (error) {
      const reason = failureReason(error);
      if (isFinalAttempt) await markBasicFailed(database, ticketId, submissionId, reason);
      throw new Error('Ticket basic analysis attempt failed');
    }
    await persistBasicOutput(database, ticketId, submissionId, basicOutput);
  }

  let queryEmbedding: number[];
  let chunks: RetrievedPublicKnowledgeChunk[];
  try {
    if (!analysisProvider) throw new TicketAnalysisError('provider_unavailable');
    const retrieval = await runtime.loadRetrievalContext();
    if (!retrieval) throw new TicketAnalysisError('provider_unavailable');
    queryEmbedding = await retrieval.embedTicketInput(input);
    chunks = await retrieval.retrievePublicChunks(queryEmbedding);
  } catch (error) {
    const reason = failureReason(error);
    if (isFinalAttempt) await markReplyFailed(database, ticketId, submissionId, reason);
    throw new Error('Ticket reply retrieval attempt failed');
  }

  if (chunks.length === 0) {
    await completeInsufficientKnowledge(database, ticketId, submissionId);
    return;
  }

  try {
    if (!analysisProvider) throw new TicketAnalysisError('provider_unavailable');
    const replyOutput = ticketReplyAnalysisOutputSchema.parse(
      await analysisProvider.analyzeReply({ ticket: input, chunks }),
    );
    if (replyOutput.outcome === 'insufficient_knowledge') {
      await completeInsufficientKnowledge(database, ticketId, submissionId);
      return;
    }
    await completeReadyReply(database, ticketId, submissionId, replyOutput.suggestedReply);
  } catch (error) {
    const reason = failureReason(error);
    if (isFinalAttempt) await markReplyFailed(database, ticketId, submissionId, reason);
    throw new Error('Ticket reply generation attempt failed');
  }
}

export function createTicketAnalysisProcessor(options: {
  database: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  runtime: TicketAnalysisRuntime;
}) {
  return (job: Job<TicketAnalysisJobData, void, typeof ticketAnalysisJobName>) =>
    processTicketAnalysis(options.database, job, options.businessWritesAllowed, options.runtime);
}

export function createTicketAnalysisWorker(options: {
  database: DatabaseClient['db'];
  redisUrl: string;
  businessWritesAllowed: boolean;
  runtime: TicketAnalysisRuntime;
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
