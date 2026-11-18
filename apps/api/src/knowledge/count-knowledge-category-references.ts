import type { UserRole } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle } from '@repo/db';
import { and, eq, or, sql } from 'drizzle-orm';

/** Admin delete protection: any article that references the category in draft or published fields. */
export async function countKnowledgeCategoryReferencesForDeletion(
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

/** Caller-visible scope: staff list/filter counts only published articles in this category. */
export async function countKnowledgeCategoryPublishedReferences(
  database: DatabaseClient['db'],
  categoryId: string,
): Promise<number> {
  const [row] = await database
    .select({ count: sql<number>`count(*)::int` })
    .from(knowledgeArticle)
    .where(
      and(
        eq(knowledgeArticle.publicationState, 'published'),
        eq(knowledgeArticle.publishedCategoryId, categoryId),
      ),
    );

  return row?.count ?? 0;
}

export async function countKnowledgeCategoryReferences(
  database: DatabaseClient['db'],
  categoryId: string,
  role: UserRole,
): Promise<number> {
  if (role === 'admin') {
    return countKnowledgeCategoryReferencesForDeletion(database, categoryId);
  }
  return countKnowledgeCategoryPublishedReferences(database, categoryId);
}
