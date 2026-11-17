import type { KnowledgeArticleListQuery, KnowledgeArticleManagementList } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle } from '@repo/db';
import { and, asc, count, desc, type SQL } from 'drizzle-orm';
import { excerptFromMarkdownBody } from './knowledge-article-list-excerpt.js';
import {
  publishedBrowseConditions,
  type WorkingContentPublicationState,
  workingContentBrowseConditions,
} from './knowledge-article-list-filters.js';

type AdminListSelection =
  | { scope: 'published'; workingState: null }
  | { scope: 'working'; workingState: WorkingContentPublicationState }
  | { scope: 'management'; workingState: null };

function buildPagination(page: number, pageSize: number, totalItems: number) {
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize);
  return { page, pageSize, totalItems, totalPages };
}

function adminListSelection(query: KnowledgeArticleListQuery): AdminListSelection {
  if (query.publicationState === 'published') {
    return { scope: 'published', workingState: null };
  }
  if (query.publicationState === 'draft' || query.publicationState === 'archived') {
    return { scope: 'working', workingState: query.publicationState };
  }
  return query.search || query.categoryId
    ? { scope: 'published', workingState: null }
    : { scope: 'management', workingState: null };
}

function buildFilters(query: KnowledgeArticleListQuery, selection: AdminListSelection): SQL[] {
  if (selection.scope === 'published') {
    return publishedBrowseConditions({
      ...(query.search ? { search: query.search } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    });
  }

  if (selection.scope === 'working') {
    return workingContentBrowseConditions({
      state: selection.workingState,
      ...(query.search ? { search: query.search } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    });
  }

  return [];
}

export async function listKnowledgeArticlesForAdmin(
  database: DatabaseClient['db'],
  query: KnowledgeArticleListQuery,
): Promise<KnowledgeArticleManagementList> {
  const selection = adminListSelection(query);
  const whereClause = and(...buildFilters(query, selection));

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
      selection.scope === 'published'
        ? desc(knowledgeArticle.publishedAt)
        : desc(knowledgeArticle.updatedAt),
      asc(knowledgeArticle.id),
    )
    .limit(query.pageSize)
    .offset(offset);

  return {
    items: rows.map((row) => {
      const browsingPublished = selection.scope === 'published';
      const categoryId = browsingPublished
        ? (row.publishedCategoryId ?? row.draftCategoryId)
        : row.draftCategoryId;
      const visibility = browsingPublished
        ? (row.publishedVisibility ?? row.draftVisibility)
        : row.draftVisibility;
      const title = browsingPublished && row.publishedTitle ? row.publishedTitle : row.draftTitle;
      const body = browsingPublished ? (row.publishedBody ?? '') : row.draftBody;

      return {
        id: row.id,
        publicationState: row.publicationState,
        title,
        publishedTitle: row.publishedTitle,
        categoryId,
        visibility,
        editVersion: row.editVersion,
        updatedAt: row.updatedAt.toISOString(),
        excerpt: excerptFromMarkdownBody(body),
      };
    }),
    pagination: buildPagination(query.page, query.pageSize, totalItems),
  };
}
