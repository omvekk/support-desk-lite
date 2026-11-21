import type { KnowledgeArticlePublishRequest } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle, knowledgeChunk } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import { lockEmbeddingDefaultForShare } from '../providers/embedding-activation-lock.js';
import {
  type DetectedKnowledgeIndexEnqueueFailure,
  enqueueKnowledgeIndex,
  type KnowledgeIndexQueue,
} from './enqueue-knowledge-index.js';
import { mapKnowledgeArticleManagement } from './knowledge-article-mapper.js';

export type PublishKnowledgeArticleResult =
  | { status: 'published'; article: ReturnType<typeof mapKnowledgeArticleManagement> }
  | { status: 'not_found' }
  | { status: 'version_conflict' };

export async function publishKnowledgeArticle(
  database: DatabaseClient['db'],
  articleId: string,
  body: KnowledgeArticlePublishRequest,
  options: {
    knowledgeIndexQueue?: KnowledgeIndexQueue;
  } = {},
): Promise<
  PublishKnowledgeArticleResult & {
    detectedIndexEnqueueFailure?: DetectedKnowledgeIndexEnqueueFailure | null;
  }
> {
  const [existing] = await database
    .select()
    .from(knowledgeArticle)
    .where(eq(knowledgeArticle.id, articleId))
    .limit(1);

  if (!existing) return { status: 'not_found' };
  if (existing.publicationState === 'archived') return { status: 'not_found' };
  if (existing.editVersion !== body.expectedEditVersion) {
    return { status: 'version_conflict' };
  }

  const now = new Date();
  const nextRevision = (existing.publishedRevision ?? 0) + 1;
  const publishingPublic = existing.draftVisibility === 'public';

  const committed = await database.transaction(async (transaction) => {
    // Lock order: Embedding default row first, then the article row.
    const activeDefault = await lockEmbeddingDefaultForShare(transaction);
    const activeActivationId = publishingPublic
      ? (activeDefault?.embeddingActivationId ?? null)
      : null;
    const indexSubmissionId = publishingPublic && activeActivationId ? crypto.randomUUID() : null;

    const [updated] = await transaction
      .update(knowledgeArticle)
      .set({
        publicationState: 'published',
        publishedTitle: existing.draftTitle,
        publishedBody: existing.draftBody,
        publishedCategoryId: existing.draftCategoryId,
        publishedVisibility: existing.draftVisibility,
        publishedRevision: nextRevision,
        publishedAt: now,
        indexSubmissionId,
        indexActivationId: activeActivationId,
        indexState: publishingPublic ? (activeActivationId ? 'pending' : 'failed') : null,
        indexFailureReason: publishingPublic && !activeActivationId ? 'provider_unavailable' : null,
        editVersion: body.expectedEditVersion + 1,
        updatedAt: now,
      })
      .where(
        and(
          eq(knowledgeArticle.id, articleId),
          eq(knowledgeArticle.editVersion, body.expectedEditVersion),
        ),
      )
      .returning();
    if (!updated) return null;
    await transaction.delete(knowledgeChunk).where(eq(knowledgeChunk.articleId, articleId));
    return { row: updated, activeActivationId, indexSubmissionId, nextRevision };
  });

  if (!committed) {
    return { status: 'version_conflict' };
  }

  let detectedIndexEnqueueFailure: DetectedKnowledgeIndexEnqueueFailure | null = null;
  if (committed.activeActivationId && committed.indexSubmissionId) {
    detectedIndexEnqueueFailure = await enqueueKnowledgeIndex({
      database,
      knowledgeIndexQueue: options.knowledgeIndexQueue,
      articleId,
      publishedRevision: committed.nextRevision,
      indexSubmissionId: committed.indexSubmissionId,
      activationId: committed.activeActivationId,
    });
  }

  let articleRow = committed.row;
  if (committed.activeActivationId && committed.indexSubmissionId) {
    const [refreshed] = await database
      .select()
      .from(knowledgeArticle)
      .where(eq(knowledgeArticle.id, articleId))
      .limit(1);
    if (refreshed) articleRow = refreshed;
  }

  return {
    status: 'published',
    article: mapKnowledgeArticleManagement(articleRow),
    detectedIndexEnqueueFailure,
  };
}
