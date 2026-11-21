import { createDbClient, knowledgeArticle, knowledgeChunk } from '@repo/db';
import { eq } from 'drizzle-orm';
import {
  demoEmbeddingActivationId,
  demoKnowledgeArticleFixtures,
  demoKnowledgeArticleId,
} from '../src/demo/demo-knowledge-fixtures.js';
import { assertIsolatedTestDatabaseUrl } from '../src/testing/isolated-test-env.js';

const databaseUrl = assertIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const database = createDbClient(databaseUrl);

try {
  for (const fixture of demoKnowledgeArticleFixtures) {
    const articleId = demoKnowledgeArticleId(fixture.key);
    await database.db
      .update(knowledgeArticle)
      .set({
        indexActivationId:
          fixture.indexState && fixture.publishedVisibility === 'public'
            ? demoEmbeddingActivationId
            : null,
        indexState: fixture.indexState,
        indexFailureReason: fixture.indexFailureReason ?? null,
      })
      .where(eq(knowledgeArticle.id, articleId));

    if (fixture.indexState === 'failed') {
      await database.db.delete(knowledgeChunk).where(eq(knowledgeChunk.articleId, articleId));
    } else if (fixture.indexState) {
      await database.db
        .update(knowledgeChunk)
        .set({ activationId: demoEmbeddingActivationId })
        .where(eq(knowledgeChunk.articleId, articleId));
    }
  }
  console.log('[e2e] reset demo knowledge article index states from fixtures');
} finally {
  await database.pool.end();
}
