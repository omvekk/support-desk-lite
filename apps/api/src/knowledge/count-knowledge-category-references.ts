import type { DatabaseClient } from '@repo/db';

/**
 * Returns how many knowledge articles reference a category in saved working or
 * published content. Article relations arrive in tickets 04/05; until then the
 * count is honestly zero for every category.
 */
export async function countKnowledgeCategoryReferences(
  _database: DatabaseClient['db'],
  _categoryId: string,
): Promise<number> {
  return 0;
}
