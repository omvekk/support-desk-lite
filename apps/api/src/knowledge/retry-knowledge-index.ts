import type { KnowledgeArticleIndexRetryRequest } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle, knowledgeChunk } from '@repo/db';
import { and, eq } from 'drizzle-orm';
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

  const [row] = await database.transaction(async (transaction) => {
    const [updated] = await transaction
      .update(knowledgeArticle)
      .set({
        indexSubmissionId,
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
    if (!updated) return [];
    await transaction.delete(knowledgeChunk).where(eq(knowledgeChunk.articleId, articleId));
    return [updated];
  });

  if (!row) return { status: 'not_retryable' };

  const detectedIndexEnqueueFailure = await enqueueKnowledgeIndex({
    database,
    knowledgeIndexQueue: options.knowledgeIndexQueue,
    articleId,
    publishedRevision: row.publishedRevision ?? existing.publishedRevision,
    indexSubmissionId,
  });

  return {
    status: 'retried',
    article: mapKnowledgeArticleManagement(row),
    detectedIndexEnqueueFailure,
  };
}
