import type { KnowledgeArticleIndexFailure } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';

type KnowledgeDatabase =
  | DatabaseClient['db']
  | Parameters<Parameters<DatabaseClient['db']['transaction']>[0]>[0];

import { knowledgeArticle, knowledgeChunk } from '@repo/db';
import { type Job, Worker, type WorkerOptions } from 'bullmq';
import { and, eq } from 'drizzle-orm';
import { redisConnectionOptions } from '../config/redis-connection.js';
import { chunkPublicKnowledgeMarkdown } from './chunk-markdown.js';
import { type KnowledgeEmbedder, KnowledgeEmbeddingError } from './embedding.js';
import {
  type KnowledgeIndexJobData,
  knowledgeIndexJobName,
  knowledgeIndexQueueName,
} from './index-queue.js';

export type KnowledgeIndexEmbeddingResolution =
  | { status: 'ready'; embed: KnowledgeEmbedder }
  | { status: 'stale' }
  | { status: 'unavailable' };

/**
 * Resolves the embedding provider captured in the job payload. Production
 * wiring loads the activation, configuration, and decrypted key once per job
 * attempt; tests supply deterministic embedders.
 */
export type KnowledgeIndexEmbeddingResolver = (
  activationId: string,
) => Promise<KnowledgeIndexEmbeddingResolution>;

function failureReason(error: unknown): KnowledgeArticleIndexFailure {
  if (error instanceof KnowledgeEmbeddingError) return error.failureReason;
  if (error instanceof Error && /timeout|timed out|abort/i.test(`${error.name} ${error.message}`)) {
    return 'timed_out';
  }
  return 'provider_unavailable';
}

async function articleStillEligible(
  database: KnowledgeDatabase,
  articleId: string,
  activationId: string,
  publishedRevision: number,
  indexSubmissionId: string,
) {
  const [row] = await database
    .select({
      publicationState: knowledgeArticle.publicationState,
      publishedVisibility: knowledgeArticle.publishedVisibility,
      publishedRevision: knowledgeArticle.publishedRevision,
      indexSubmissionId: knowledgeArticle.indexSubmissionId,
      indexActivationId: knowledgeArticle.indexActivationId,
      indexState: knowledgeArticle.indexState,
      publishedTitle: knowledgeArticle.publishedTitle,
      publishedBody: knowledgeArticle.publishedBody,
    })
    .from(knowledgeArticle)
    .where(eq(knowledgeArticle.id, articleId))
    .limit(1);

  if (!row) return null;
  if (row.publicationState !== 'published' || row.publishedVisibility !== 'public') return null;
  if (row.publishedRevision !== publishedRevision) return null;
  if (row.indexSubmissionId !== indexSubmissionId) return null;
  if (row.indexActivationId !== activationId) return null;
  if (row.indexState !== 'pending' && row.indexState !== 'processing') {
    return null;
  }
  if (!row.publishedTitle || row.publishedBody === null) return null;
  return { title: row.publishedTitle, body: row.publishedBody };
}

async function processKnowledgeIndex(
  database: DatabaseClient['db'],
  job: Job<KnowledgeIndexJobData, void, typeof knowledgeIndexJobName>,
  businessWritesAllowed: boolean,
  resolveEmbedding: KnowledgeIndexEmbeddingResolver,
) {
  if (!businessWritesAllowed || job.name !== knowledgeIndexJobName) return;

  const { articleId, publishedRevision, indexSubmissionId, activationId } = job.data;
  if (typeof activationId !== 'string' || activationId.length === 0) return;

  const markedProcessing = await database.transaction(async (transaction) => {
    const eligible = await articleStillEligible(
      transaction,
      articleId,
      activationId,
      publishedRevision,
      indexSubmissionId,
    );
    if (!eligible) return null;

    const [row] = await transaction
      .select({ indexState: knowledgeArticle.indexState })
      .from(knowledgeArticle)
      .where(eq(knowledgeArticle.id, articleId))
      .for('update')
      .limit(1);
    if (!row || row.indexState === 'available') return null;
    if (row.indexState !== 'pending' && row.indexState !== 'processing') return null;
    if (row.indexState === 'pending') {
      await transaction
        .update(knowledgeArticle)
        .set({ indexState: 'processing', updatedAt: new Date() })
        .where(
          and(
            eq(knowledgeArticle.id, articleId),
            eq(knowledgeArticle.indexSubmissionId, indexSubmissionId),
            eq(knowledgeArticle.indexActivationId, activationId),
            eq(knowledgeArticle.indexState, 'pending'),
          ),
        );
    }
    return eligible;
  });
  if (!markedProcessing) return;

  let chunks: ReturnType<typeof chunkPublicKnowledgeMarkdown>;
  let embeddings: number[][];
  try {
    const embedding = await resolveEmbedding(activationId);
    // A superseded job no-ops before any provider call. If the captured
    // activation is still current but its configuration/key is unusable, the
    // ordinary final-attempt failure path records a retryable failure.
    if (embedding.status === 'stale') return;
    if (embedding.status === 'unavailable') {
      throw new KnowledgeEmbeddingError('provider_unavailable');
    }

    chunks = chunkPublicKnowledgeMarkdown({
      title: markedProcessing.title,
      body: markedProcessing.body,
    });
    embeddings = await embedding.embed(chunks.map((chunk) => chunk.content));
    if (embeddings.length !== chunks.length) {
      throw new KnowledgeEmbeddingError('invalid_response');
    }
  } catch (error) {
    const reason = failureReason(error);
    const attempts = job.opts.attempts ?? 1;
    if (job.attemptsMade + 1 >= attempts) {
      await database.transaction(async (transaction) => {
        const eligible = await articleStillEligible(
          transaction,
          articleId,
          activationId,
          publishedRevision,
          indexSubmissionId,
        );
        if (!eligible) return;
        await transaction
          .update(knowledgeArticle)
          .set({
            indexState: 'failed',
            indexFailureReason: reason,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(knowledgeArticle.id, articleId),
              eq(knowledgeArticle.indexSubmissionId, indexSubmissionId),
              eq(knowledgeArticle.indexActivationId, activationId),
              eq(knowledgeArticle.indexState, 'processing'),
            ),
          );
      });
    }
    throw error;
  }

  await database.transaction(async (transaction) => {
    const [locked] = await transaction
      .select({
        publicationState: knowledgeArticle.publicationState,
        publishedVisibility: knowledgeArticle.publishedVisibility,
        publishedRevision: knowledgeArticle.publishedRevision,
        indexSubmissionId: knowledgeArticle.indexSubmissionId,
        indexActivationId: knowledgeArticle.indexActivationId,
        indexState: knowledgeArticle.indexState,
      })
      .from(knowledgeArticle)
      .where(eq(knowledgeArticle.id, articleId))
      .for('update')
      .limit(1);

    if (!locked) return;
    if (
      locked.publicationState !== 'published' ||
      locked.publishedVisibility !== 'public' ||
      locked.publishedRevision !== publishedRevision ||
      locked.indexSubmissionId !== indexSubmissionId ||
      locked.indexActivationId !== activationId ||
      locked.indexState !== 'processing'
    ) {
      return;
    }

    const [updated] = await transaction
      .update(knowledgeArticle)
      .set({
        indexState: 'available',
        indexFailureReason: null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(knowledgeArticle.id, articleId),
          eq(knowledgeArticle.indexSubmissionId, indexSubmissionId),
          eq(knowledgeArticle.indexActivationId, activationId),
          eq(knowledgeArticle.indexState, 'processing'),
          eq(knowledgeArticle.publishedRevision, publishedRevision),
        ),
      )
      .returning({ id: knowledgeArticle.id });

    if (!updated) return;

    await transaction.delete(knowledgeChunk).where(eq(knowledgeChunk.articleId, articleId));
    if (chunks.length > 0) {
      await transaction.insert(knowledgeChunk).values(
        chunks.map((chunk, index) => {
          const embedding = embeddings[index];
          if (!embedding) throw new KnowledgeEmbeddingError('invalid_response');
          return {
            articleId,
            publishedRevision,
            indexSubmissionId,
            activationId,
            ordinal: chunk.ordinal,
            sectionContext: chunk.sectionContext,
            content: chunk.content,
            embedding,
          };
        }),
      );
    }
  });
}

export function createKnowledgeIndexProcessor(options: {
  database: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  resolveEmbedding: KnowledgeIndexEmbeddingResolver;
}) {
  return (job: Job<KnowledgeIndexJobData, void, typeof knowledgeIndexJobName>) =>
    processKnowledgeIndex(
      options.database,
      job,
      options.businessWritesAllowed,
      options.resolveEmbedding,
    );
}

export function createKnowledgeIndexWorker(options: {
  database: DatabaseClient['db'];
  redisUrl: string;
  businessWritesAllowed: boolean;
  resolveEmbedding: KnowledgeIndexEmbeddingResolver;
  workerOptions?: Pick<WorkerOptions, 'lockDuration' | 'stalledInterval' | 'maxStalledCount'>;
}) {
  if (!options.businessWritesAllowed) return null;
  return new Worker<KnowledgeIndexJobData, void, typeof knowledgeIndexJobName>(
    knowledgeIndexQueueName,
    createKnowledgeIndexProcessor(options),
    {
      connection: redisConnectionOptions(options.redisUrl),
      concurrency: 1,
      ...options.workerOptions,
    },
  );
}
