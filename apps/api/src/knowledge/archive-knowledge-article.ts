import type { KnowledgeArticleArchiveRequest } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle, knowledgeChunk } from '@repo/db';
import { and, eq, ne } from 'drizzle-orm';
import { lockEmbeddingDefaultForShare } from '../providers/embedding-activation-lock.js';
import { mapKnowledgeArticleManagement } from './knowledge-article-mapper.js';

export type ArchiveKnowledgeArticleResult =
  | { status: 'archived'; article: ReturnType<typeof mapKnowledgeArticleManagement> }
  | { status: 'not_found' }
  | { status: 'version_conflict' }
  | { status: 'not_archivable' };

export async function archiveKnowledgeArticle(
  database: DatabaseClient['db'],
  articleId: string,
  body: KnowledgeArticleArchiveRequest,
): Promise<ArchiveKnowledgeArticleResult> {
  const [existing] = await database
    .select()
    .from(knowledgeArticle)
    .where(eq(knowledgeArticle.id, articleId))
    .limit(1);

  if (!existing) return { status: 'not_found' };
  if (existing.publicationState === 'archived') return { status: 'not_archivable' };
  if (existing.editVersion !== body.expectedEditVersion) {
    return { status: 'version_conflict' };
  }

  const now = new Date();

  const [row] = await database.transaction(async (transaction) => {
    // Lock order: Embedding default row first, then the article row.
    await lockEmbeddingDefaultForShare(transaction);
    const [updated] = await transaction
      .update(knowledgeArticle)
      .set({
        publicationState: 'archived',
        indexSubmissionId: null,
        indexActivationId: null,
        indexState: null,
        indexFailureReason: null,
        editVersion: body.expectedEditVersion + 1,
        updatedAt: now,
      })
      .where(
        and(
          eq(knowledgeArticle.id, articleId),
          ne(knowledgeArticle.publicationState, 'archived'),
          eq(knowledgeArticle.editVersion, body.expectedEditVersion),
        ),
      )
      .returning();
    if (!updated) return [];
    await transaction.delete(knowledgeChunk).where(eq(knowledgeChunk.articleId, articleId));
    return [updated];
  });

  if (!row) {
    const [current] = await database
      .select({ publicationState: knowledgeArticle.publicationState })
      .from(knowledgeArticle)
      .where(eq(knowledgeArticle.id, articleId))
      .limit(1);
    if (!current) return { status: 'not_found' };
    if (current.publicationState === 'archived') return { status: 'not_archivable' };
    return { status: 'version_conflict' };
  }

  return { status: 'archived', article: mapKnowledgeArticleManagement(row) };
}
