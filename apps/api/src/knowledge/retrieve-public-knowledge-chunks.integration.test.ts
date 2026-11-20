import { createDbClient, knowledgeArticle, knowledgeCategory, knowledgeChunk } from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createTestEmbeddingActivation,
  deleteTestEmbeddingActivation,
  type TestEmbeddingActivation,
} from '../testing/embedding-activation-fixture.js';
import { readIsolatedTestDatabaseUrl } from '../testing/isolated-test-env.js';
import { purgeOversizedKnowledgeTestCategories } from '../testing/purge-oversized-knowledge-test-categories.js';
import { createDeterministicKnowledgeEmbedder } from './embedding.js';
import {
  buildTicketRetrievalQueryText,
  publicKnowledgeRetrievalMaxCosineDistance,
  retrieveEligiblePublicKnowledgeChunks,
} from './retrieve-public-knowledge-chunks.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);

if (!testDatabaseUrl) {
  describe.skip('retrieve eligible public knowledge chunks integration', () => {});
} else {
  describe('retrieve eligible public knowledge chunks integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const embed = createDeterministicKnowledgeEmbedder();
    const suffix = crypto.randomUUID();
    const categoryId = crypto.randomUUID();
    const publicArticleId = crypto.randomUUID();
    const internalArticleId = crypto.randomUUID();
    const draftArticleId = crypto.randomUUID();
    const indexSubmissionId = crypto.randomUUID();
    const articleIds = [publicArticleId, internalArticleId, draftArticleId];
    let active: TestEmbeddingActivation;
    let older: TestEmbeddingActivation;

    beforeAll(async () => {
      await purgeOversizedKnowledgeTestCategories(database.db);
      active = await createTestEmbeddingActivation(database.db, {
        label: `retrieve-${suffix.slice(0, 8)}`,
      });
      older = await createTestEmbeddingActivation(database.db, {
        label: `retrieve-old-${suffix.slice(0, 8)}`,
        makeDefault: false,
      });
      await database.db.insert(knowledgeCategory).values({
        id: categoryId,
        name: `kb09-${suffix.slice(0, 8)}`,
      });

      const queryText = buildTicketRetrievalQueryText({
        subject: 'Export reset',
        description: 'Open Settings and run export reset for date filters.',
      });
      const publicBody = queryText;
      const internalBody = 'Internal-only escalation contacts.';
      const draftBody = 'Draft article should never match.';

      const rows = [
        {
          id: publicArticleId,
          body: publicBody,
          state: 'published' as const,
          visibility: 'public' as const,
          indexed: true,
        },
        {
          id: internalArticleId,
          body: internalBody,
          state: 'published' as const,
          visibility: 'internal' as const,
          indexed: true,
        },
        {
          id: draftArticleId,
          body: draftBody,
          state: 'draft' as const,
          visibility: 'public' as const,
          indexed: false,
        },
      ];

      for (const row of rows) {
        await database.db.insert(knowledgeArticle).values({
          id: row.id,
          publicationState: row.state,
          draftTitle: `Article ${suffix}`,
          draftBody: row.body,
          draftCategoryId: categoryId,
          draftVisibility: row.visibility,
          publishedTitle: row.state === 'published' ? `Published ${suffix}` : null,
          publishedBody: row.state === 'published' ? row.body : null,
          publishedCategoryId: row.state === 'published' ? categoryId : null,
          publishedVisibility: row.state === 'published' ? row.visibility : null,
          publishedRevision: row.indexed ? 1 : null,
          indexSubmissionId: row.indexed ? indexSubmissionId : null,
          indexActivationId: row.indexed ? active.activationId : null,
          indexState: row.indexed ? 'available' : null,
        });
      }

      const publicEmbedding = (await embed([publicBody]))[0];
      const internalEmbedding = (await embed([internalBody]))[0];
      if (!publicEmbedding || !internalEmbedding) throw new Error('Embeddings missing');

      await database.db.insert(knowledgeChunk).values([
        {
          articleId: publicArticleId,
          publishedRevision: 1,
          indexSubmissionId,
          activationId: active.activationId,
          ordinal: 1,
          sectionContext: 'Reset export',
          content: publicBody,
          embedding: publicEmbedding,
        },
        {
          // Legacy chunk without managed activation identity must never match.
          articleId: publicArticleId,
          publishedRevision: 1,
          indexSubmissionId,
          activationId: null,
          ordinal: 2,
          sectionContext: 'Legacy reset export',
          content: `${publicBody} legacy`,
          embedding: publicEmbedding,
        },
        {
          // Chunk from another activation must never match the active space.
          articleId: publicArticleId,
          publishedRevision: 1,
          indexSubmissionId,
          activationId: older.activationId,
          ordinal: 3,
          sectionContext: 'Older reset export',
          content: `${publicBody} older`,
          embedding: publicEmbedding,
        },
        {
          articleId: internalArticleId,
          publishedRevision: 1,
          indexSubmissionId,
          activationId: active.activationId,
          ordinal: 1,
          sectionContext: 'Internal',
          content: internalBody,
          embedding: internalEmbedding,
        },
      ]);
    });

    afterAll(async () => {
      await database.db.delete(knowledgeChunk).where(inArray(knowledgeChunk.articleId, articleIds));
      await database.db.delete(knowledgeArticle).where(inArray(knowledgeArticle.id, articleIds));
      await database.db.delete(knowledgeCategory).where(eq(knowledgeCategory.id, categoryId));
      await deleteTestEmbeddingActivation(database.db, active);
      await deleteTestEmbeddingActivation(database.db, older);
      await database.pool.end();
    });

    it('returns only current published public indexed chunks within the distance threshold', async () => {
      const queryText = buildTicketRetrievalQueryText({
        subject: 'Export reset',
        description: 'Open Settings and run export reset for date filters.',
      });
      const queryEmbedding = (await embed([queryText]))[0];
      if (!queryEmbedding) throw new Error('Query embedding missing');

      const chunks = await retrieveEligiblePublicKnowledgeChunks(
        database,
        active.activationId,
        queryEmbedding,
        {
          maxDistance: publicKnowledgeRetrievalMaxCosineDistance,
          limit: 5,
        },
      );

      expect(chunks.length).toBeGreaterThan(0);
      expect(chunks.length).toBeLessThanOrEqual(5);
      expect(chunks.every((chunk) => chunk.content === queryText)).toBe(true);
      expect(chunks.some((chunk) => chunk.content.includes('Internal-only'))).toBe(false);
      expect(chunks.some((chunk) => chunk.content.includes('legacy'))).toBe(false);
      expect(chunks.some((chunk) => chunk.content.includes('older'))).toBe(false);

      const olderChunks = await retrieveEligiblePublicKnowledgeChunks(
        database,
        older.activationId,
        queryEmbedding,
        { maxDistance: publicKnowledgeRetrievalMaxCosineDistance, limit: 5 },
      );
      expect(olderChunks).toHaveLength(0);
    });
  });
}
