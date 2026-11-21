import type { DatabaseClient } from '@repo/db';
import {
  embeddingActivation,
  knowledgeArticle,
  knowledgeCategory,
  knowledgeChunk,
  providerConfiguration,
  providerDefault,
} from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import {
  demoEmbeddingActivationId,
  demoEmbeddingProviderConfigurationId,
  demoKnowledgeArticleFixtures,
  demoKnowledgeArticleId,
  demoKnowledgeCategoryFixtures,
  demoKnowledgeCategoryId,
} from './demo-knowledge-fixtures.js';

/** Removes deterministic demo knowledge rows from an isolated test database. */
export async function purgeDemoKnowledgeFixtures(database: DatabaseClient['db']): Promise<void> {
  const articleIds = demoKnowledgeArticleFixtures.map((article) =>
    demoKnowledgeArticleId(article.key),
  );
  const categoryIds = demoKnowledgeCategoryFixtures.map((category) =>
    demoKnowledgeCategoryId(category.key),
  );

  await database.delete(knowledgeChunk).where(inArray(knowledgeChunk.articleId, articleIds));
  await database.delete(knowledgeArticle).where(inArray(knowledgeArticle.id, articleIds));
  await database.delete(knowledgeCategory).where(inArray(knowledgeCategory.id, categoryIds));
  await database
    .delete(providerDefault)
    .where(eq(providerDefault.embeddingActivationId, demoEmbeddingActivationId));
  await database
    .delete(embeddingActivation)
    .where(eq(embeddingActivation.id, demoEmbeddingActivationId));
  await database
    .delete(providerConfiguration)
    .where(eq(providerConfiguration.id, demoEmbeddingProviderConfigurationId));
}
