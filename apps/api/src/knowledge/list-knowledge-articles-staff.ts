import type { KnowledgeArticleListQuery, KnowledgeArticleStaffList } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle } from '@repo/db';
import { and, asc, count, desc, eq, isNotNull } from 'drizzle-orm';

function buildPagination(page: number, pageSize: number, totalItems: number) {
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize);
  return { page, pageSize, totalItems, totalPages };
}

export async function listKnowledgeArticlesForStaff(
  database: DatabaseClient['db'],
  query: KnowledgeArticleListQuery,
): Promise<KnowledgeArticleStaffList> {
  const readable = and(
    eq(knowledgeArticle.publicationState, 'published'),
    isNotNull(knowledgeArticle.publishedTitle),
    isNotNull(knowledgeArticle.publishedCategoryId),
    isNotNull(knowledgeArticle.publishedVisibility),
    isNotNull(knowledgeArticle.publishedAt),
  );

  const totalRows = await database
    .select({ totalItems: count() })
    .from(knowledgeArticle)
    .where(readable);
  const totalItems = Number(totalRows[0]?.totalItems ?? 0);

  const offset = (query.page - 1) * query.pageSize;

  const rows = await database
    .select({
      id: knowledgeArticle.id,
      publishedTitle: knowledgeArticle.publishedTitle,
      publishedCategoryId: knowledgeArticle.publishedCategoryId,
      publishedVisibility: knowledgeArticle.publishedVisibility,
      publishedAt: knowledgeArticle.publishedAt,
      updatedAt: knowledgeArticle.updatedAt,
    })
    .from(knowledgeArticle)
    .where(readable)
    .orderBy(desc(knowledgeArticle.publishedAt), asc(knowledgeArticle.id))
    .limit(query.pageSize)
    .offset(offset);

  return {
    items: rows.map((row) => ({
      id: row.id,
      title: row.publishedTitle ?? '',
      categoryId: row.publishedCategoryId ?? '',
      visibility: row.publishedVisibility ?? 'internal',
      publishedAt: row.publishedAt?.toISOString() ?? row.updatedAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    pagination: buildPagination(query.page, query.pageSize, totalItems),
  };
}
