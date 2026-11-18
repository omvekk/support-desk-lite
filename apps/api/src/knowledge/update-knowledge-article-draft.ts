import type { KnowledgeArticleDraftUpdateRequest } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle, knowledgeCategory } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import { mapKnowledgeArticleManagement } from './knowledge-article-mapper.js';

export type UpdateKnowledgeArticleDraftResult =
  | { status: 'updated'; article: ReturnType<typeof mapKnowledgeArticleManagement> }
  | { status: 'not_found' }
  | { status: 'category_not_found' }
  | { status: 'version_conflict' }
  | { status: 'archived_read_only' };

export async function updateKnowledgeArticleDraft(
  database: DatabaseClient['db'],
  articleId: string,
  body: KnowledgeArticleDraftUpdateRequest,
): Promise<UpdateKnowledgeArticleDraftResult> {
  const [locked] = await database
    .select({ publicationState: knowledgeArticle.publicationState })
    .from(knowledgeArticle)
    .where(eq(knowledgeArticle.id, articleId))
    .limit(1);
  if (!locked) return { status: 'not_found' };
  if (locked.publicationState === 'archived') return { status: 'archived_read_only' };

  const [category] = await database
    .select({ id: knowledgeCategory.id })
    .from(knowledgeCategory)
    .where(eq(knowledgeCategory.id, body.categoryId))
    .limit(1);
  if (!category) return { status: 'category_not_found' };

  const [row] = await database
    .update(knowledgeArticle)
    .set({
      draftTitle: body.title,
      draftBody: body.body,
      draftCategoryId: body.categoryId,
      draftVisibility: body.visibility,
      editVersion: body.expectedEditVersion + 1,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(knowledgeArticle.id, articleId),
        eq(knowledgeArticle.editVersion, body.expectedEditVersion),
      ),
    )
    .returning();

  if (!row) {
    const [existing] = await database
      .select({ id: knowledgeArticle.id })
      .from(knowledgeArticle)
      .where(eq(knowledgeArticle.id, articleId))
      .limit(1);
    if (!existing) return { status: 'not_found' };
    return { status: 'version_conflict' };
  }

  return { status: 'updated', article: mapKnowledgeArticleManagement(row) };
}
