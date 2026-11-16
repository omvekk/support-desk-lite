import type { KnowledgeArticlePublishRequest } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle } from '@repo/db';
import { and, eq } from 'drizzle-orm';

import { mapKnowledgeArticleManagement } from './knowledge-article-mapper.js';

export type PublishKnowledgeArticleResult =
  | { status: 'published'; article: ReturnType<typeof mapKnowledgeArticleManagement> }
  | { status: 'not_found' }
  | { status: 'version_conflict' }
  | { status: 'public_publication_not_available' };

export async function publishKnowledgeArticle(
  database: DatabaseClient['db'],
  articleId: string,
  body: KnowledgeArticlePublishRequest,
): Promise<PublishKnowledgeArticleResult> {
  const [existing] = await database
    .select()
    .from(knowledgeArticle)
    .where(eq(knowledgeArticle.id, articleId))
    .limit(1);

  if (!existing) return { status: 'not_found' };
  if (existing.editVersion !== body.expectedEditVersion) {
    return { status: 'version_conflict' };
  }

  if (existing.draftVisibility === 'public') {
    return { status: 'public_publication_not_available' };
  }

  const now = new Date();
  const nextRevision = (existing.publishedRevision ?? 0) + 1;

  const [row] = await database
    .update(knowledgeArticle)
    .set({
      publicationState: 'published',
      publishedTitle: existing.draftTitle,
      publishedBody: existing.draftBody,
      publishedCategoryId: existing.draftCategoryId,
      publishedVisibility: existing.draftVisibility,
      publishedRevision: nextRevision,
      publishedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(knowledgeArticle.id, articleId),
        eq(knowledgeArticle.editVersion, body.expectedEditVersion),
      ),
    )
    .returning();

  if (!row) {
    return { status: 'version_conflict' };
  }

  return { status: 'published', article: mapKnowledgeArticleManagement(row) };
}
