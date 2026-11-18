import type { KnowledgeArticlePublishRequest } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle, knowledgeChunk } from '@repo/db';
import { and, eq } from 'drizzle-orm';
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
  const indexSubmissionId = publishingPublic ? crypto.randomUUID() : null;

  const [row] = await database.transaction(async (transaction) => {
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
        indexSubmissionId: publishingPublic ? indexSubmissionId : null,
        indexState: publishingPublic ? 'pending' : null,
        indexFailureReason: null,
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
    if (!updated) return [];
    await transaction.delete(knowledgeChunk).where(eq(knowledgeChunk.articleId, articleId));
    return [updated];
  });

  if (!row) {
    return { status: 'version_conflict' };
  }

  let detectedIndexEnqueueFailure: DetectedKnowledgeIndexEnqueueFailure | null = null;
  if (publishingPublic && indexSubmissionId) {
    detectedIndexEnqueueFailure = await enqueueKnowledgeIndex({
      database,
      knowledgeIndexQueue: options.knowledgeIndexQueue,
      articleId,
      publishedRevision: nextRevision,
      indexSubmissionId,
    });
  }

  let articleRow = row;
  if (publishingPublic && indexSubmissionId) {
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
