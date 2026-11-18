import type { KnowledgeArticleCreateRequest } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle, knowledgeCategory } from '@repo/db';
import { eq } from 'drizzle-orm';
import { mapKnowledgeArticleManagement } from './knowledge-article-mapper.js';

export type CreateKnowledgeArticleResult =
  | { status: 'created'; article: ReturnType<typeof mapKnowledgeArticleManagement> }
  | { status: 'category_not_found' };

export async function createKnowledgeArticle(
  database: DatabaseClient['db'],
  body: KnowledgeArticleCreateRequest,
) {
  const [category] = await database
    .select({ id: knowledgeCategory.id })
    .from(knowledgeCategory)
    .where(eq(knowledgeCategory.id, body.categoryId))
    .limit(1);
  if (!category) return { status: 'category_not_found' as const };

  const [row] = await database
    .insert(knowledgeArticle)
    .values({
      draftTitle: body.title,
      draftBody: body.body,
      draftCategoryId: body.categoryId,
      draftVisibility: body.visibility,
      publicationState: 'draft',
      editVersion: 1,
    })
    .returning();
  if (!row) throw new Error('Failed to create knowledge article');

  return { status: 'created' as const, article: mapKnowledgeArticleManagement(row) };
}
