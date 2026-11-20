import type { KnowledgeArticleIndexFailure } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { knowledgeArticle } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import { type KnowledgeIndexJobData, knowledgeIndexJobName } from './index-queue.js';

export type KnowledgeIndexQueue = {
  add(
    name: typeof knowledgeIndexJobName,
    data: KnowledgeIndexJobData,
    options?: { jobId: string },
  ): Promise<unknown>;
};

export type DetectedKnowledgeIndexEnqueueFailure = {
  failureReason: KnowledgeArticleIndexFailure;
};

export async function enqueueKnowledgeIndex(options: {
  database: DatabaseClient['db'];
  knowledgeIndexQueue: KnowledgeIndexQueue | undefined;
  articleId: string;
  publishedRevision: number;
  indexSubmissionId: string;
  activationId: string;
}): Promise<DetectedKnowledgeIndexEnqueueFailure | null> {
  try {
    if (!options.knowledgeIndexQueue) throw new Error('Knowledge index queue is unavailable');
    await options.knowledgeIndexQueue.add(
      knowledgeIndexJobName,
      {
        articleId: options.articleId,
        publishedRevision: options.publishedRevision,
        indexSubmissionId: options.indexSubmissionId,
        activationId: options.activationId,
      },
      { jobId: options.indexSubmissionId },
    );
    return null;
  } catch {
    try {
      const [failed] = await options.database
        .update(knowledgeArticle)
        .set({
          indexState: 'failed',
          indexFailureReason: 'provider_unavailable',
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(knowledgeArticle.id, options.articleId),
            eq(knowledgeArticle.indexSubmissionId, options.indexSubmissionId),
            eq(knowledgeArticle.indexActivationId, options.activationId),
            eq(knowledgeArticle.indexState, 'pending'),
          ),
        )
        .returning({ indexFailureReason: knowledgeArticle.indexFailureReason });
      if (!failed?.indexFailureReason) return null;
      return { failureReason: failed.indexFailureReason };
    } catch {
      return null;
    }
  }
}
