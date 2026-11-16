import type { KnowledgeArticleListQuery, KnowledgeArticleManagementList } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle } from '@repo/db';
import { and, asc, count, desc, eq, type SQL } from 'drizzle-orm';

function buildPagination(page: number, pageSize: number, totalItems: number) {
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize);
  return { page, pageSize, totalItems, totalPages };
}

export async function listKnowledgeArticlesForAdmin(
  database: DatabaseClient['db'],
  query: KnowledgeArticleListQuery,
): Promise<KnowledgeArticleManagementList> {
  const filters: SQL[] = [];
  if (query.publicationState) {
    filters.push(eq(knowledgeArticle.publicationState, query.publicationState));
  }
  const whereClause = filters.length === 0 ? undefined : and(...filters);

  const totalRows = await database
    .select({ totalItems: count() })
    .from(knowledgeArticle)
    .where(whereClause);
  const totalItems = Number(totalRows[0]?.totalItems ?? 0);

  const offset = (query.page - 1) * query.pageSize;

  const rows = await database
    .select({
      id: knowledgeArticle.id,
      publicationState: knowledgeArticle.publicationState,
      draftTitle: knowledgeArticle.draftTitle,
      publishedTitle: knowledgeArticle.publishedTitle,
      draftCategoryId: knowledgeArticle.draftCategoryId,
      draftVisibility: knowledgeArticle.draftVisibility,
      editVersion: knowledgeArticle.editVersion,
      updatedAt: knowledgeArticle.updatedAt,
    })
    .from(knowledgeArticle)
    .where(whereClause)
    .orderBy(desc(knowledgeArticle.updatedAt), asc(knowledgeArticle.id))
    .limit(query.pageSize)
    .offset(offset);

  return {
    items: rows.map((row) => ({
      id: row.id,
      publicationState: row.publicationState,
      title: row.draftTitle,
      publishedTitle: row.publishedTitle,
      categoryId: row.draftCategoryId,
      visibility: row.draftVisibility,
      editVersion: row.editVersion,
      updatedAt: row.updatedAt.toISOString(),
    })),
    pagination: buildPagination(query.page, query.pageSize, totalItems),
  };
}
