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
import { createDeterministicKnowledgeEmbedder } from '../knowledge/embedding.js';
import type { ApiKeyCipher } from '../providers/api-key-cipher.js';
import { createApiKeyCipher, decodeApiKeyEncryptionKey } from '../providers/api-key-cipher.js';
import { lockEmbeddingDefaultForUpdate } from '../providers/embedding-activation-lock.js';
import { demoFixtureUuid } from './demo-fixture-ids.js';
import {
  demoEmbeddingActivationId,
  demoEmbeddingApiKey,
  demoEmbeddingBaseUrl,
  demoEmbeddingEncryptionKeyBase64,
  demoEmbeddingModelId,
  demoEmbeddingProviderConfigurationId,
  demoKnowledgeArticleFixtures,
  demoKnowledgeArticleId,
  demoKnowledgeCategoryFixtures,
  demoKnowledgeCategoryId,
} from './demo-knowledge-fixtures.js';

export type DemoKnowledgeSeedOptions = {
  apiKeyCipher?: ApiKeyCipher;
  /**
   * Test-only seam for the seed/Admin-activation lock-order regression. It runs
   * after seed holds both the demo configuration row and the Embedding default
   * row, so a concurrent activation can be coordinated against the exact lock
   * order used in production. It is a no-op when omitted.
   */
  afterEmbeddingDefaultLock?: () => Promise<void> | void;
};

export async function seedDemoKnowledge(
  database: DatabaseClient['db'],
  options: DemoKnowledgeSeedOptions = {},
): Promise<void> {
  const apiKeyCipher =
    options.apiKeyCipher ??
    createApiKeyCipher(decodeApiKeyEncryptionKey(demoEmbeddingEncryptionKeyBase64));
  const categoryIds = new Map(
    demoKnowledgeCategoryFixtures.map((category) => [
      category.key,
      demoKnowledgeCategoryId(category.key),
    ]),
  );
  const seededAt = new Date(Date.UTC(2026, 9, 15, 8, 0));

  let contentActivationId = demoEmbeddingActivationId;

  await database.transaction(async (transaction) => {
    // Lock order matches Admin activation: configuration row first, then the
    // Embedding default row. Reversing these in either writer lets seed and a
    // concurrent activation each hold one row and wait for the other (40P01).
    await transaction
      .insert(providerConfiguration)
      .values({
        id: demoEmbeddingProviderConfigurationId,
        providerType: 'embedding',
        displayName: 'Demo deterministic embedding',
        baseUrl: demoEmbeddingBaseUrl,
        modelId: demoEmbeddingModelId,
        apiKeyEncrypted: apiKeyCipher.encrypt(demoEmbeddingApiKey, 'embedding'),
        requestDimensions: false,
        createdAt: seededAt,
        updatedAt: seededAt,
      })
      .onConflictDoNothing();
    const [demoConfiguration] = await transaction
      .select({ id: providerConfiguration.id })
      .from(providerConfiguration)
      .where(eq(providerConfiguration.id, demoEmbeddingProviderConfigurationId))
      .for('update')
      .limit(1);
    if (!demoConfiguration) {
      throw new Error('Demo embedding provider configuration was not available');
    }

    await transaction
      .insert(embeddingActivation)
      .values({
        id: demoEmbeddingActivationId,
        providerConfigurationId: demoEmbeddingProviderConfigurationId,
        modelId: demoEmbeddingModelId,
        baseUrl: demoEmbeddingBaseUrl,
        requestDimensions: false,
        activatedAt: seededAt,
      })
      .onConflictDoNothing();

    const lockedEmbeddingDefault = await lockEmbeddingDefaultForUpdate(transaction, seededAt);
    await options.afterEmbeddingDefaultLock?.();
    const lockedPointer = lockedEmbeddingDefault.providerConfigurationId;
    const lockedActivation = lockedEmbeddingDefault.embeddingActivationId;

    // Admin selections are authoritative. The demo default is only installed
    // when no default exists yet or the demo configuration is already selected
    // without an Admin activation. A non-demo activation on the demo
    // configuration is an Admin choice and must survive re-seeding.
    const installDemoDefault =
      lockedPointer === null ||
      (lockedPointer === demoEmbeddingProviderConfigurationId &&
        (lockedActivation === null || lockedActivation === demoEmbeddingActivationId));
    if (installDemoDefault) {
      await transaction
        .update(providerDefault)
        .set({
          providerConfigurationId: demoEmbeddingProviderConfigurationId,
          embeddingActivationId: demoEmbeddingActivationId,
          updatedAt: seededAt,
        })
        .where(eq(providerDefault.providerType, 'embedding'));
    } else if (
      lockedPointer === demoEmbeddingProviderConfigurationId &&
      lockedActivation !== null
    ) {
      // Keep newly seeded demo content in the active vector space when an Admin
      // activated the demo configuration itself.
      contentActivationId = lockedActivation;
    }

    await transaction
      .insert(knowledgeCategory)
      .values(
        demoKnowledgeCategoryFixtures.map((category) => ({
          id: categoryIds.get(category.key) as string,
          name: category.name,
          createdAt: seededAt,
          updatedAt: seededAt,
        })),
      )
      .onConflictDoNothing();

    await transaction
      .insert(knowledgeArticle)
      .values(
        demoKnowledgeArticleFixtures.map((article, index) => {
          const categoryId = categoryIds.get(article.categoryKey);
          if (!categoryId) throw new Error(`Missing category for demo article ${article.key}`);
          const articleId = demoKnowledgeArticleId(article.key);
          const publishedAt =
            article.publicationState === 'published' || article.publicationState === 'archived'
              ? new Date(seededAt.getTime() + index * 60 * 60 * 1000)
              : null;
          const indexSubmissionId =
            article.indexState && article.publishedVisibility === 'public'
              ? demoFixtureUuid(`knowledge/index-submission/${article.key}`)
              : null;
          return {
            id: articleId,
            publicationState: article.publicationState,
            draftTitle: article.draftTitle,
            draftBody: article.draftBody,
            draftCategoryId: categoryId,
            draftVisibility: article.draftVisibility,
            publishedTitle: article.publishedTitle ?? null,
            publishedBody: article.publishedBody ?? null,
            publishedCategoryId: article.publicationState === 'draft' ? null : categoryId,
            publishedVisibility: article.publishedVisibility ?? null,
            publishedRevision: article.publishedRevision ?? null,
            editVersion: article.publicationState === 'archived' ? 3 : 1,
            publishedAt,
            indexSubmissionId,
            indexActivationId: indexSubmissionId && article.indexState ? contentActivationId : null,
            indexState: article.indexState,
            indexFailureReason: article.indexFailureReason ?? null,
            createdAt: seededAt,
            updatedAt: seededAt,
          };
        }),
      )
      .onConflictDoNothing();
  });

  const embed = createDeterministicKnowledgeEmbedder();
  const articlesNeedingChunks = demoKnowledgeArticleFixtures.filter(
    (article) => article.indexState === 'available' && article.sections.length > 0,
  );
  if (articlesNeedingChunks.length === 0) return;

  const articleIds = articlesNeedingChunks.map((article) => demoKnowledgeArticleId(article.key));
  const existingChunks = await database
    .select({ articleId: knowledgeChunk.articleId })
    .from(knowledgeChunk)
    .where(inArray(knowledgeChunk.articleId, articleIds));
  const alreadyIndexed = new Set(existingChunks.map((row) => row.articleId));

  const chunkRows: (typeof knowledgeChunk.$inferInsert)[] = [];
  for (const article of articlesNeedingChunks) {
    const articleId = demoKnowledgeArticleId(article.key);
    if (alreadyIndexed.has(articleId)) continue;
    const submissionId = demoFixtureUuid(`knowledge/index-submission/${article.key}`);
    const revision = article.publishedRevision ?? 1;
    const texts = article.sections.map(
      (section) => `${section.sectionContext}\n${section.content}`,
    );
    const embeddings = await embed(texts);
    article.sections.forEach((section, ordinal) => {
      const embedding = embeddings[ordinal] ?? embeddings[0];
      if (!embedding) throw new Error(`Demo knowledge chunk embedding missing for ${article.key}`);
      chunkRows.push({
        id: demoFixtureUuid(`knowledge/chunk/${article.key}/${ordinal}`),
        articleId,
        publishedRevision: revision,
        indexSubmissionId: submissionId,
        activationId: contentActivationId,
        ordinal,
        sectionContext: section.sectionContext,
        content: section.content,
        embedding,
        createdAt: seededAt,
      });
    });
  }

  if (chunkRows.length === 0) return;

  await database.insert(knowledgeChunk).values(chunkRows).onConflictDoNothing();
}
