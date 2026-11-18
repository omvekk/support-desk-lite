import type { DatabaseClient } from '@repo/db';
import { knowledgeArticle, knowledgeCategory, knowledgeChunk } from '@repo/db';
import { inArray, or, sql } from 'drizzle-orm';

/** Removes integration-test pollution: categories whose names violate the API max(40) contract. */
export async function purgeOversizedKnowledgeTestCategories(
  database: DatabaseClient['db'],
): Promise<void> {
  const oversized = await database
    .select({ id: knowledgeCategory.id })
    .from(knowledgeCategory)
    .where(sql`char_length(${knowledgeCategory.name}) > 40`);
  if (oversized.length === 0) return;

  const categoryIds = oversized.map((row) => row.id);
  const articles = await database
    .select({ id: knowledgeArticle.id })
    .from(knowledgeArticle)
    .where(
      or(
        inArray(knowledgeArticle.draftCategoryId, categoryIds),
        inArray(knowledgeArticle.publishedCategoryId, categoryIds),
      ),
    );
  const articleIds = articles.map((row) => row.id);
  if (articleIds.length > 0) {
    await database.delete(knowledgeChunk).where(inArray(knowledgeChunk.articleId, articleIds));
    await database.delete(knowledgeArticle).where(inArray(knowledgeArticle.id, articleIds));
  }
  await database.delete(knowledgeCategory).where(inArray(knowledgeCategory.id, categoryIds));
}
