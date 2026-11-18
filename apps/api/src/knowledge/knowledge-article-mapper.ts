import type { KnowledgeArticleManagement, KnowledgeArticleReading } from '@repo/contracts';
import type { knowledgeArticle } from '@repo/db';

import { resolveKnowledgeArticleIndexing } from './knowledge-article-indexing.js';

type KnowledgeArticleRow = typeof knowledgeArticle.$inferSelect;

function mapPublishedRow(row: KnowledgeArticleRow) {
  if (
    row.publishedTitle === null ||
    row.publishedBody === null ||
    row.publishedCategoryId === null ||
    row.publishedVisibility === null ||
    row.publishedRevision === null ||
    row.publishedAt === null
  ) {
    return null;
  }

  return {
    title: row.publishedTitle,
    body: row.publishedBody,
    categoryId: row.publishedCategoryId,
    visibility: row.publishedVisibility,
    revision: row.publishedRevision,
    publishedAt: row.publishedAt.toISOString(),
  };
}

export function mapKnowledgeArticleManagement(
  row: KnowledgeArticleRow,
): KnowledgeArticleManagement {
  const published = mapPublishedRow(row);
  return {
    id: row.id,
    publicationState: row.publicationState,
    draft: {
      title: row.draftTitle,
      body: row.draftBody,
      categoryId: row.draftCategoryId,
      visibility: row.draftVisibility,
    },
    published,
    indexing: resolveKnowledgeArticleIndexing(row),
    editVersion: row.editVersion,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapKnowledgeArticleReading(
  row: KnowledgeArticleRow,
): KnowledgeArticleReading | null {
  const published = mapPublishedRow(row);
  if (row.publicationState !== 'published' || !published) {
    return null;
  }

  return {
    id: row.id,
    publicationState: 'published',
    published,
    updatedAt: row.updatedAt.toISOString(),
  };
}
