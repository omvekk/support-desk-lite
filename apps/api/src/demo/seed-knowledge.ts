import type { DatabaseClient } from '@repo/db';
import {
  embeddingActivation,
  knowledgeArticle,
  knowledgeCategory,
  knowledgeChunk,
  providerConfiguration,
  providerDefault,
} from '@repo/db';
import { eq, inArray, ne } from 'drizzle-orm';
import { createDeterministicKnowledgeEmbedder } from '../knowledge/embedding.js';
import type { ApiKeyCipher } from '../providers/api-key-cipher.js';
import { createApiKeyCipher, decodeApiKeyEncryptionKey } from '../providers/api-key-cipher.js';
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
};

/**
 * Seeds offline demo knowledge.
 *
 * The fixed demo activation owns the deterministic demo vectors. When any
 * Admin activation or Admin-selected default already exists, knowledge index
 * initialization is skipped entirely: existing pointers, submissions, states,
 * and chunks are left untouched, and missing demo articles are inserted
 * without index identity. Admin activation later rebuilds knowledge through
 * the normal index Worker.
 */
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

  let initializeDemoIndex = false;

  await database.transaction(async (transaction) => {
    const [existingDefault] = await transaction
      .select({
        providerConfigurationId: providerDefault.providerConfigurationId,
        embeddingActivationId: providerDefault.embeddingActivationId,
      })
      .from(providerDefault)
      .where(eq(providerDefault.providerType, 'embedding'))
      .limit(1);
    const [adminActivation] = await transaction
      .select({ id: embeddingActivation.id })
      .from(embeddingActivation)
      .where(ne(embeddingActivation.id, demoEmbeddingActivationId))
      .limit(1);

    const pointer = existingDefault?.providerConfigurationId ?? null;
    const activation = existingDefault?.embeddingActivationId ?? null;
    const canInitializeDemoIndex =
      !adminActivation &&
      (pointer === null ||
        (pointer === demoEmbeddingProviderConfigurationId &&
          (activation === null || activation === demoEmbeddingActivationId)));

    if (canInitializeDemoIndex) {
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

      await transaction
        .insert(providerDefault)
        .values({
          providerType: 'embedding',
          providerConfigurationId: demoEmbeddingProviderConfigurationId,
          embeddingActivationId: demoEmbeddingActivationId,
          updatedAt: seededAt,
        })
        .onConflictDoNothing({ target: providerDefault.providerType });

      // Re-read under the default lock so a concurrent Admin activation that
      // committed after the first check wins and seed leaves its index alone.
      const [lockedDefault] = await transaction
        .select({
          providerConfigurationId: providerDefault.providerConfigurationId,
          embeddingActivationId: providerDefault.embeddingActivationId,
        })
        .from(providerDefault)
        .where(eq(providerDefault.providerType, 'embedding'))
        .for('update')
        .limit(1);
      const [adminActivationAfterLock] = await transaction
        .select({ id: embeddingActivation.id })
        .from(embeddingActivation)
        .where(ne(embeddingActivation.id, demoEmbeddingActivationId))
        .limit(1);

      const stillSafeToInstall =
        !adminActivationAfterLock &&
        (lockedDefault?.providerConfigurationId === null ||
          (lockedDefault?.providerConfigurationId === demoEmbeddingProviderConfigurationId &&
            (lockedDefault?.embeddingActivationId === null ||
              lockedDefault?.embeddingActivationId === demoEmbeddingActivationId)));

      if (stillSafeToInstall) {
        await transaction
          .update(providerDefault)
          .set({
            providerConfigurationId: demoEmbeddingProviderConfigurationId,
            embeddingActivationId: demoEmbeddingActivationId,
            updatedAt: seededAt,
          })
          .where(eq(providerDefault.providerType, 'embedding'));
        initializeDemoIndex = true;
      }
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
            initializeDemoIndex && article.indexState && article.publishedVisibility === 'public'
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
            indexActivationId:
              initializeDemoIndex && indexSubmissionId && article.indexState
                ? demoEmbeddingActivationId
                : null,
            indexState: initializeDemoIndex ? article.indexState : null,
            indexFailureReason: initializeDemoIndex ? (article.indexFailureReason ?? null) : null,
            createdAt: seededAt,
            updatedAt: seededAt,
          };
        }),
      )
      .onConflictDoNothing();
  });

  if (!initializeDemoIndex) return;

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
    const texts = article.sections.map((section) =>
      article.key === 'webhook-retry-duplicate-delivery' ||
      article.key === 'invoice-pdf-after-rename'
        ? section.content
        : `${section.sectionContext}\n${section.content}`,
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
        activationId: demoEmbeddingActivationId,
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
