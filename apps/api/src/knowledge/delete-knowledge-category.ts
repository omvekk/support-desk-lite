import { type DatabaseClient, knowledgeCategory } from '@repo/db';
import { eq } from 'drizzle-orm';
import { countKnowledgeCategoryReferencesForDeletion } from './count-knowledge-category-references.js';

export type DeleteKnowledgeCategoryResult =
  | { status: 'deleted'; id: string }
  | { status: 'not_found' }
  | { status: 'referenced' };

export async function deleteKnowledgeCategory(
  database: DatabaseClient['db'],
  categoryId: string,
): Promise<DeleteKnowledgeCategoryResult> {
  const [existing] = await database
    .select({ id: knowledgeCategory.id })
    .from(knowledgeCategory)
    .where(eq(knowledgeCategory.id, categoryId))
    .limit(1);
  if (!existing) return { status: 'not_found' };

  const referenceCount = await countKnowledgeCategoryReferencesForDeletion(database, categoryId);
  if (referenceCount > 0) return { status: 'referenced' };

  await database.delete(knowledgeCategory).where(eq(knowledgeCategory.id, categoryId));
  return { status: 'deleted', id: categoryId };
}
