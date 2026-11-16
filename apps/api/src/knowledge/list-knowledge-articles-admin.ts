import type { KnowledgeArticleListQuery, KnowledgeArticleManagementList } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle } from '@repo/db';
import { asc, eq } from 'drizzle-orm';

export async function listKnowledgeArticlesForAdmin(
  database: DatabaseClient['db'],
  query: KnowledgeArticleListQuery,
): Promise<KnowledgeArticleManagementList> {
  const where = query.publicationState
    ? eq(knowledgeArticle.publicationState, query.publicationState)
    : undefined;

  const rows = await database
    .select({
      id: knowledgeArticle.id,
      publicationState: knowledgeArticle.publicationState,
      draftTitle: knowledgeArticle.draftTitle,
      draftCategoryId: knowledgeArticle.draftCategoryId,
      draftVisibility: knowledgeArticle.draftVisibility,
      editVersion: knowledgeArticle.editVersion,
      updatedAt: knowledgeArticle.updatedAt,
    })
    .from(knowledgeArticle)
    .where(where)
    .orderBy(asc(knowledgeArticle.updatedAt), asc(knowledgeArticle.id));

  return {
    items: rows.map((row) => ({
      id: row.id,
      publicationState: row.publicationState,
      title: row.draftTitle,
      categoryId: row.draftCategoryId,
      visibility: row.draftVisibility,
      editVersion: row.editVersion,
      updatedAt: row.updatedAt.toISOString(),
    })),
  };
}
