import type {
  CurrentUser,
  EmbeddingRebuildSummary,
  ProviderDefault,
  ProviderType,
} from '@repo/contracts';
import {
  type DatabaseClient,
  embeddingActivation,
  knowledgeArticle,
  providerConfiguration,
  providerDefault,
  user,
} from '@repo/db';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { KnowledgeIndexQueue } from '../knowledge/enqueue-knowledge-index.js';
import { enqueueKnowledgeIndex } from '../knowledge/enqueue-knowledge-index.js';
import type { ApiKeyCipher } from './api-key-cipher.js';
import { lockEmbeddingDefaultForUpdate } from './embedding-activation-lock.js';
import { loadEmbeddingRebuildSummary } from './embedding-rebuild-summary.js';
import { mapProviderDefaultRow } from './provider-configuration-mapper.js';

export type ActivateProviderConfigurationOptions = {
  businessWritesAllowed: boolean;
  supportedProviderTypes: readonly ProviderType[];
  apiKeyCipher?: ApiKeyCipher;
  knowledgeIndexQueue?: KnowledgeIndexQueue;
};

export type ActivateProviderConfigurationResult =
  | { status: 'not_found' }
  | { status: 'inactive_user' }
  | { status: 'read_only' }
  | { status: 'unsupported_type' }
  | { status: 'unavailable' }
  | {
      status: 'activated' | 'unchanged';
      default: ProviderDefault;
      changed: boolean;
      previousProviderConfigurationId: string | null;
      embeddingRebuild: EmbeddingRebuildSummary | null;
    };

type RebuildArticle = {
  articleId: string;
  publishedRevision: number;
  indexSubmissionId: string;
};

export async function activateProviderConfiguration(
  database: DatabaseClient['db'],
  providerConfigurationId: string,
  currentUser: CurrentUser,
  options: ActivateProviderConfigurationOptions,
): Promise<ActivateProviderConfigurationResult> {
  const result = await database.transaction(async (transaction) => {
    const now = new Date();

    const [activeUser] = await transaction
      .select({ id: user.id })
      .from(user)
      .where(
        and(
          eq(user.id, currentUser.id),
          eq(user.role, currentUser.role),
          eq(user.status, 'active'),
        ),
      )
      .for('share')
      .limit(1);
    if (!activeUser) return { status: 'inactive_user' as const };
    if (!options.businessWritesAllowed) return { status: 'read_only' as const };

    const [target] = await transaction
      .select({
        id: providerConfiguration.id,
        providerType: providerConfiguration.providerType,
        modelId: providerConfiguration.modelId,
        baseUrl: providerConfiguration.baseUrl,
        requestDimensions: providerConfiguration.requestDimensions,
        apiKeyEncrypted: providerConfiguration.apiKeyEncrypted,
      })
      .from(providerConfiguration)
      .where(eq(providerConfiguration.id, providerConfigurationId))
      .for('update')
      .limit(1);
    if (!target) return { status: 'not_found' as const };
    if (!options.supportedProviderTypes.includes(target.providerType)) {
      return { status: 'unsupported_type' as const };
    }

    if (target.providerType === 'analysis') {
      const [currentDefault] = await transaction
        .select({
          providerConfigurationId: providerDefault.providerConfigurationId,
          updatedAt: providerDefault.updatedAt,
        })
        .from(providerDefault)
        .where(eq(providerDefault.providerType, 'analysis'))
        .for('update')
        .limit(1);

      if (currentDefault?.providerConfigurationId === target.id) {
        return {
          status: 'unchanged' as const,
          default: mapProviderDefaultRow({
            providerType: 'analysis',
            providerConfigurationId: target.id,
            updatedAt: currentDefault.updatedAt,
          }),
          changed: false,
          previousProviderConfigurationId: target.id,
          embeddingRebuild: null,
        };
      }

      const [updated] = await transaction
        .insert(providerDefault)
        .values({
          providerType: 'analysis',
          providerConfigurationId: target.id,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: providerDefault.providerType,
          set: { providerConfigurationId: target.id, updatedAt: now },
        })
        .returning({
          providerType: providerDefault.providerType,
          providerConfigurationId: providerDefault.providerConfigurationId,
          updatedAt: providerDefault.updatedAt,
        });
      if (!updated?.providerConfigurationId) {
        throw new Error('Provider default activation did not return a configuration');
      }

      return {
        status: 'activated' as const,
        default: mapProviderDefaultRow({
          providerType: updated.providerType,
          providerConfigurationId: updated.providerConfigurationId,
          updatedAt: updated.updatedAt,
        }),
        changed: true,
        previousProviderConfigurationId: currentDefault?.providerConfigurationId ?? null,
        embeddingRebuild: null,
      };
    }

    const currentDefault = await lockEmbeddingDefaultForUpdate(transaction, now);
    const previousActivationId = currentDefault.embeddingActivationId;

    if (currentDefault.providerConfigurationId === target.id && previousActivationId !== null) {
      const [currentActivation] = await transaction
        .select({ id: embeddingActivation.id })
        .from(embeddingActivation)
        .where(
          and(
            eq(embeddingActivation.id, previousActivationId),
            isNull(embeddingActivation.supersededAt),
          ),
        )
        .limit(1);
      if (currentActivation) {
        return {
          status: 'unchanged' as const,
          default: mapProviderDefaultRow({
            providerType: 'embedding',
            providerConfigurationId: target.id,
            updatedAt: currentDefault.updatedAt,
          }),
          changed: false,
          previousProviderConfigurationId: target.id,
          embeddingRebuild: null,
          embeddingActivationId: currentActivation.id,
          rebuildArticles: [] as RebuildArticle[],
        };
      }
    }

    if (!options.apiKeyCipher) return { status: 'unavailable' as const };
    try {
      options.apiKeyCipher.decrypt(target.apiKeyEncrypted, 'embedding');
    } catch {
      return { status: 'unavailable' as const };
    }

    const [activation] = await transaction
      .insert(embeddingActivation)
      .values({
        providerConfigurationId: target.id,
        modelId: target.modelId,
        baseUrl: target.baseUrl,
        requestDimensions: target.requestDimensions,
        activatedAt: now,
      })
      .returning({ id: embeddingActivation.id, activatedAt: embeddingActivation.activatedAt });
    if (!activation) throw new Error('Embedding activation was not created');

    const eligibleArticles = await transaction
      .select({
        id: knowledgeArticle.id,
        publishedRevision: knowledgeArticle.publishedRevision,
      })
      .from(knowledgeArticle)
      .where(
        and(
          eq(knowledgeArticle.publicationState, 'published'),
          eq(knowledgeArticle.publishedVisibility, 'public'),
          sql`${knowledgeArticle.publishedRevision} IS NOT NULL`,
          sql`${knowledgeArticle.publishedTitle} IS NOT NULL`,
          sql`${knowledgeArticle.publishedBody} IS NOT NULL`,
        ),
      )
      .orderBy(asc(knowledgeArticle.id))
      .for('update');

    const rebuildArticles: RebuildArticle[] = [];
    for (const article of eligibleArticles) {
      if (article.publishedRevision === null) continue;
      const indexSubmissionId = crypto.randomUUID();
      await transaction
        .update(knowledgeArticle)
        .set({
          indexSubmissionId,
          indexActivationId: activation.id,
          indexState: 'pending',
          indexFailureReason: null,
          updatedAt: now,
        })
        .where(eq(knowledgeArticle.id, article.id));
      rebuildArticles.push({
        articleId: article.id,
        publishedRevision: article.publishedRevision,
        indexSubmissionId,
      });
    }

    if (previousActivationId && previousActivationId !== activation.id) {
      await transaction
        .update(embeddingActivation)
        .set({ supersededAt: now })
        .where(
          and(
            eq(embeddingActivation.id, previousActivationId),
            isNull(embeddingActivation.supersededAt),
          ),
        );
    }

    await transaction
      .update(providerDefault)
      .set({
        providerConfigurationId: target.id,
        embeddingActivationId: activation.id,
        updatedAt: now,
      })
      .where(eq(providerDefault.providerType, 'embedding'));

    return {
      status: 'activated' as const,
      default: mapProviderDefaultRow({
        providerType: 'embedding',
        providerConfigurationId: target.id,
        updatedAt: now,
      }),
      changed: true,
      previousProviderConfigurationId: currentDefault.providerConfigurationId,
      embeddingRebuild: null,
      embeddingActivationId: activation.id,
      rebuildArticles,
    };
  });

  if (!('embeddingActivationId' in result) || !result.embeddingActivationId) return result;

  for (const article of result.rebuildArticles) {
    await enqueueKnowledgeIndex({
      database,
      knowledgeIndexQueue: options.knowledgeIndexQueue,
      articleId: article.articleId,
      publishedRevision: article.publishedRevision,
      indexSubmissionId: article.indexSubmissionId,
      activationId: result.embeddingActivationId,
    });
  }

  return {
    ...result,
    embeddingRebuild: await loadEmbeddingRebuildSummary(database),
  };
}
