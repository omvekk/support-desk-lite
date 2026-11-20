import type { KnowledgeArticleIndexRetryRequest } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle, knowledgeChunk } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import { lockEmbeddingDefaultForShare } from '../providers/embedding-activation-lock.js';
import {
  type DetectedKnowledgeIndexEnqueueFailure,
  enqueueKnowledgeIndex,
  type KnowledgeIndexQueue,
} from './enqueue-knowledge-index.js';
import { mapKnowledgeArticleManagement } from './knowledge-article-mapper.js';

export type RetryKnowledgeIndexResult =
  | {
      status: 'retried';
      article: ReturnType<typeof mapKnowledgeArticleManagement>;
      detectedIndexEnqueueFailure?: DetectedKnowledgeIndexEnqueueFailure | null;
    }
  | { status: 'not_found' }
  | { status: 'version_conflict' }
  | { status: 'not_retryable' };

export async function retryKnowledgeIndex(
  database: DatabaseClient['db'],
  articleId: string,
  body: KnowledgeArticleIndexRetryRequest,
  options: {
    knowledgeIndexQueue?: KnowledgeIndexQueue;
  } = {},
): Promise<RetryKnowledgeIndexResult> {
  const [existing] = await database
    .select()
    .from(knowledgeArticle)
    .where(eq(knowledgeArticle.id, articleId))
    .limit(1);

  if (!existing) return { status: 'not_found' };
  if (existing.editVersion !== body.expectedEditVersion) {
    return { status: 'version_conflict' };
  }
  if (
    existing.publicationState !== 'published' ||
    existing.publishedVisibility !== 'public' ||
    existing.publishedRevision == null ||
    existing.indexState !== 'failed'
  ) {
    return { status: 'not_retryable' };
  }

  const indexSubmissionId = crypto.randomUUID();
  const now = new Date();

  const committed = await database.transaction(async (transaction) => {
    // Lock order: Embedding default row first, then the article row.
    const activeDefault = await lockEmbeddingDefaultForShare(transaction);
    const activeActivationId = activeDefault?.embeddingActivationId ?? null;
    if (!activeActivationId) return null;

    const [updated] = await transaction
      .update(knowledgeArticle)
      .set({
        indexSubmissionId,
        indexActivationId: activeActivationId,
        indexState: 'pending',
        indexFailureReason: null,
        editVersion: body.expectedEditVersion + 1,
        updatedAt: now,
      })
      .where(
        and(
          eq(knowledgeArticle.id, articleId),
          eq(knowledgeArticle.editVersion, body.expectedEditVersion),
          eq(knowledgeArticle.indexState, 'failed'),
          eq(knowledgeArticle.publishedRevision, existing.publishedRevision as number),
        ),
      )
      .returning();
    if (!updated) return null;
    await transaction.delete(knowledgeChunk).where(eq(knowledgeChunk.articleId, articleId));
    return { row: updated, activeActivationId };
  });

  if (!committed) return { status: 'not_retryable' };

  const detectedIndexEnqueueFailure = await enqueueKnowledgeIndex({
    database,
    knowledgeIndexQueue: options.knowledgeIndexQueue,
    articleId,
    publishedRevision: committed.row.publishedRevision ?? existing.publishedRevision,
    indexSubmissionId,
    activationId: committed.activeActivationId,
  });

  return {
    status: 'retried',
    article: mapKnowledgeArticleManagement(committed.row),
    detectedIndexEnqueueFailure,
  };
}
