import type { KnowledgeArticleManagement } from '@repo/contracts';
import type { knowledgeArticle } from '@repo/db';

type KnowledgeArticleRow = typeof knowledgeArticle.$inferSelect;

export function resolveKnowledgeArticleIndexing(
  row: KnowledgeArticleRow,
): KnowledgeArticleManagement['indexing'] {
  if (
    row.publicationState !== 'published' ||
    row.publishedVisibility !== 'public' ||
    row.publishedRevision === null
  ) {
    return { status: 'not_applicable' };
  }

  if (!row.indexState) {
    return { status: 'not_applicable' };
  }

  if (row.indexState === 'failed') {
    return {
      status: 'failed',
      failureReason: row.indexFailureReason ?? 'provider_unavailable',
    };
  }

  return { status: row.indexState };
}
