import type { KnowledgeCategoryUpdateRequest } from '@repo/contracts';
import { type DatabaseClient, knowledgeCategory } from '@repo/db';
import { and, eq, ne } from 'drizzle-orm';
import { countKnowledgeCategoryReferences } from './count-knowledge-category-references.js';
import { mapKnowledgeCategoryRow } from './knowledge-category-mapper.js';

export type UpdateKnowledgeCategoryResult =
  | { status: 'updated'; category: ReturnType<typeof mapKnowledgeCategoryRow> }
  | { status: 'not_found' }
  | { status: 'name_conflict' };

export async function updateKnowledgeCategory(
  database: DatabaseClient['db'],
  categoryId: string,
  request: KnowledgeCategoryUpdateRequest,
): Promise<UpdateKnowledgeCategoryResult> {
  const [existing] = await database
    .select({ id: knowledgeCategory.id })
    .from(knowledgeCategory)
    .where(eq(knowledgeCategory.id, categoryId))
    .limit(1);
  if (!existing) return { status: 'not_found' };

  const [conflict] = await database
    .select({ id: knowledgeCategory.id })
    .from(knowledgeCategory)
    .where(and(eq(knowledgeCategory.name, request.name), ne(knowledgeCategory.id, categoryId)))
    .limit(1);
  if (conflict) return { status: 'name_conflict' };

  const now = new Date();
  const [updated] = await database
    .update(knowledgeCategory)
    .set({ name: request.name, updatedAt: now })
    .where(eq(knowledgeCategory.id, categoryId))
    .returning({
      id: knowledgeCategory.id,
      name: knowledgeCategory.name,
      createdAt: knowledgeCategory.createdAt,
      updatedAt: knowledgeCategory.updatedAt,
    });
  if (!updated) return { status: 'not_found' };

  const referenceCount = await countKnowledgeCategoryReferences(database, updated.id, 'admin');
  return { status: 'updated', category: mapKnowledgeCategoryRow(updated, referenceCount) };
}
