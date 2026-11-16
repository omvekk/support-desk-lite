import type { KnowledgeArticleManagement } from '@repo/contracts';
import type { knowledgeArticle } from '@repo/db';

type KnowledgeArticleRow = typeof knowledgeArticle.$inferSelect;

export function resolveKnowledgeArticleIndexing(
  _row: KnowledgeArticleRow,
): KnowledgeArticleManagement['indexing'] {
  return 'not_applicable';
}
