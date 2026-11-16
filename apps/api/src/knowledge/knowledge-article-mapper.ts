import type { KnowledgeArticleManagement } from '@repo/contracts';
import type { knowledgeArticle } from '@repo/db';

type KnowledgeArticleRow = typeof knowledgeArticle.$inferSelect;

export function mapKnowledgeArticleManagement(
  row: KnowledgeArticleRow,
): KnowledgeArticleManagement {
  return {
    id: row.id,
    publicationState: row.publicationState,
    draft: {
      title: row.draftTitle,
      body: row.draftBody,
      categoryId: row.draftCategoryId,
      visibility: row.draftVisibility,
    },
    editVersion: row.editVersion,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
