import type { KnowledgeCategoryCreateRequest } from '@repo/contracts';
import { type DatabaseClient, knowledgeCategory } from '@repo/db';
import { countKnowledgeCategoryReferences } from './count-knowledge-category-references.js';
import { mapKnowledgeCategoryRow } from './knowledge-category-mapper.js';

export type CreateKnowledgeCategoryResult =
  | { status: 'created'; category: ReturnType<typeof mapKnowledgeCategoryRow> }
  | { status: 'name_conflict' };

export async function createKnowledgeCategory(
  database: DatabaseClient['db'],
  request: KnowledgeCategoryCreateRequest,
): Promise<CreateKnowledgeCategoryResult> {
  const now = new Date();
  try {
    const [created] = await database
      .insert(knowledgeCategory)
      .values({
        name: request.name,
        createdAt: now,
        updatedAt: now,
      })
      .returning({
        id: knowledgeCategory.id,
        name: knowledgeCategory.name,
        createdAt: knowledgeCategory.createdAt,
        updatedAt: knowledgeCategory.updatedAt,
      });
    if (!created) throw new Error('Knowledge category insert did not return a row');

    const referenceCount = await countKnowledgeCategoryReferences(database, created.id, 'admin');
    return { status: 'created', category: mapKnowledgeCategoryRow(created, referenceCount) };
  } catch (error) {
    if (isUniqueNameViolation(error)) return { status: 'name_conflict' };
    throw error;
  }
}

function isUniqueNameViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === '23505'
  );
}
