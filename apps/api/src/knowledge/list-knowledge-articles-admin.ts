import type { KnowledgeArticleListQuery, KnowledgeArticleManagementList } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle } from '@repo/db';
import { and, asc, count, desc, eq, type SQL } from 'drizzle-orm';
import { excerptFromMarkdownBody } from './knowledge-article-list-excerpt.js';
import { publishedBrowseConditions } from './knowledge-article-published-filters.js';

function buildPagination(page: number, pageSize: number, totalItems: number) {
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize);
  return { page, pageSize, totalItems, totalPages };
}

function browsePublishedContent(query: KnowledgeArticleListQuery): boolean {
  return Boolean(query.search || query.categoryId);
}

export async function listKnowledgeArticlesForAdmin(
  database: DatabaseClient['db'],
  query: KnowledgeArticleListQuery,
): Promise<KnowledgeArticleManagementList> {
  const filters: SQL[] = [];

  if (browsePublishedContent(query)) {
    filters.push(
      ...publishedBrowseConditions({
        ...(query.search ? { search: query.search } : {}),
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      }),
    );
    if (query.publicationState) {
      filters.push(eq(knowledgeArticle.publicationState, query.publicationState));
    }
  } else if (query.publicationState) {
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
      publishedCategoryId: knowledgeArticle.publishedCategoryId,
      draftCategoryId: knowledgeArticle.draftCategoryId,
      draftBody: knowledgeArticle.draftBody,
      draftVisibility: knowledgeArticle.draftVisibility,
      publishedBody: knowledgeArticle.publishedBody,
      publishedVisibility: knowledgeArticle.publishedVisibility,
      editVersion: knowledgeArticle.editVersion,
      updatedAt: knowledgeArticle.updatedAt,
    })
    .from(knowledgeArticle)
    .where(whereClause)
    .orderBy(
      browsePublishedContent(query)
        ? desc(knowledgeArticle.publishedAt)
        : desc(knowledgeArticle.updatedAt),
      asc(knowledgeArticle.id),
    )
    .limit(query.pageSize)
    .offset(offset);

  return {
    items: rows.map((row) => {
      const browsingPublished = browsePublishedContent(query);
      const categoryId = browsingPublished
        ? (row.publishedCategoryId ?? row.draftCategoryId)
        : row.draftCategoryId;
      const visibility = browsingPublished
        ? (row.publishedVisibility ?? row.draftVisibility)
        : row.draftVisibility;
      const title = browsingPublished && row.publishedTitle ? row.publishedTitle : row.draftTitle;
      const body = browsingPublished ? (row.publishedBody ?? row.draftBody) : row.draftBody;

      return {
        id: row.id,
        publicationState: row.publicationState,
        title,
        publishedTitle: row.publishedTitle,
        categoryId,
        visibility,
        editVersion: row.editVersion,
        updatedAt: row.updatedAt.toISOString(),
        excerpt: excerptFromMarkdownBody(body ?? ''),
      };
    }),
    pagination: buildPagination(query.page, query.pageSize, totalItems),
  };
}
