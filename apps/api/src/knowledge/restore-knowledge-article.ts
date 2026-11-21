import type { KnowledgeArticleRestoreRequest } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import { lockEmbeddingDefaultForShare } from '../providers/embedding-activation-lock.js';
import { mapKnowledgeArticleManagement } from './knowledge-article-mapper.js';

export type RestoreKnowledgeArticleResult =
  | { status: 'restored'; article: ReturnType<typeof mapKnowledgeArticleManagement> }
  | { status: 'not_found' }
  | { status: 'version_conflict' }
  | { status: 'not_restorable' };

export async function restoreKnowledgeArticle(
  database: DatabaseClient['db'],
  articleId: string,
  body: KnowledgeArticleRestoreRequest,
): Promise<RestoreKnowledgeArticleResult> {
  const [existing] = await database
    .select()
    .from(knowledgeArticle)
    .where(eq(knowledgeArticle.id, articleId))
    .limit(1);

  if (!existing) return { status: 'not_found' };
  if (existing.publicationState !== 'archived') return { status: 'not_restorable' };
  if (existing.editVersion !== body.expectedEditVersion) {
    return { status: 'version_conflict' };
  }

  const now = new Date();

  const [row] = await database.transaction(async (transaction) => {
    // Lock order: Embedding default row first, then the article row.
    await lockEmbeddingDefaultForShare(transaction);
    return transaction
      .update(knowledgeArticle)
      .set({
        publicationState: 'draft',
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
          eq(knowledgeArticle.publicationState, 'archived'),
          eq(knowledgeArticle.editVersion, body.expectedEditVersion),
        ),
      )
      .returning();
  });

  if (!row) {
    const [current] = await database
      .select({ publicationState: knowledgeArticle.publicationState })
      .from(knowledgeArticle)
      .where(eq(knowledgeArticle.id, articleId))
      .limit(1);
    if (!current) return { status: 'not_found' };
    if (current.publicationState !== 'archived') return { status: 'not_restorable' };
    return { status: 'version_conflict' };
  }

  return { status: 'restored', article: mapKnowledgeArticleManagement(row) };
}
