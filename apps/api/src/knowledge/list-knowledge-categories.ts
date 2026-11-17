import type { CurrentUser, KnowledgeCategoryList } from '@repo/contracts';
import { type DatabaseClient, knowledgeCategory } from '@repo/db';
import { asc } from 'drizzle-orm';
import { countKnowledgeCategoryReferences } from './count-knowledge-category-references.js';
import { mapKnowledgeCategoryRow } from './knowledge-category-mapper.js';

export async function listKnowledgeCategories(
  database: DatabaseClient['db'],
  currentUser: CurrentUser,
): Promise<KnowledgeCategoryList> {
  const rows = await database
    .select({
      id: knowledgeCategory.id,
      name: knowledgeCategory.name,
      createdAt: knowledgeCategory.createdAt,
      updatedAt: knowledgeCategory.updatedAt,
    })
    .from(knowledgeCategory)
    .orderBy(asc(knowledgeCategory.createdAt), asc(knowledgeCategory.id));

  const items = await Promise.all(
    rows.map(async (row) => {
      const referenceCount = await countKnowledgeCategoryReferences(
        database,
        row.id,
        currentUser.role,
      );
      return mapKnowledgeCategoryRow(row, referenceCount);
    }),
  );

  return { items };
}
