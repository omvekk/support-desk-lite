import { type DatabaseClient, knowledgeArticle } from '@repo/db';
import { eq, or, sql } from 'drizzle-orm';

export async function countKnowledgeCategoryReferences(
  database: DatabaseClient['db'],
  categoryId: string,
): Promise<number> {
  const [row] = await database
    .select({ count: sql<number>`count(*)::int` })
    .from(knowledgeArticle)
    .where(
      or(
        eq(knowledgeArticle.draftCategoryId, categoryId),
        eq(knowledgeArticle.publishedCategoryId, categoryId),
      ),
    );

  return row?.count ?? 0;
}
