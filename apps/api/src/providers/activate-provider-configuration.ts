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
} from '@repo/db';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { KnowledgeIndexQueue } from '../knowledge/enqueue-knowledge-index.js';
import { enqueueKnowledgeIndex } from '../knowledge/enqueue-knowledge-index.js';
import type { ApiKeyCipher } from './api-key-cipher.js';
import { lockEmbeddingDefaultForUpdate } from './embedding-activation-lock.js';
import { loadEmbeddingRebuildSummary } from './embedding-rebuild-summary.js';
import { mapProviderDefaultRow } from './provider-configuration-mapper.js';
import { checkProviderWriteAccess } from './write-access.js';

export type ActivateProviderConfigurationOptions = {
  businessWritesAllowed: boolean;
  supportedProviderTypes: readonly ProviderType[];
  apiKeyCipher?: ApiKeyCipher;
  knowledgeIndexQueue?: KnowledgeIndexQueue;
};

type ActivationSuccess = {
  status: 'activated' | 'unchanged';
  default: ProviderDefault;
  changed: boolean;
  previousProviderConfigurationId: string | null;
  embeddingRebuild: EmbeddingRebuildSummary | null;
};

export type ActivateProviderConfigurationResult =
  | { status: 'not_found' }
  | { status: 'inactive_user' }
  | { status: 'read_only' }
  | { status: 'unsupported_type' }
  | { status: 'unavailable' }
  | ActivationSuccess;

type RebuildArticle = {
  articleId: string;
  publishedRevision: number;
  indexSubmissionId: string;
};

/**
 * Internal transaction result. Only Embedding activation carries the new or
 * current activation identity and the rebuild submissions; the exported
 * result strips these fields so callers cannot depend on transaction-only
 * state.
 */
type ActivationTransactionSuccess = {
  default: ProviderDefault;
  changed: boolean;
  previousProviderConfigurationId: string | null;
  embeddingActivationId: string | null;
  rebuildArticles: RebuildArticle[];
} & ({ status: 'activated' } | { status: 'unchanged' });

type ActivationTransactionResult =
  | { status: 'not_found' }
  | { status: 'inactive_user' }
  | { status: 'read_only' }
  | { status: 'unsupported_type' }
  | { status: 'unavailable' }
  | ActivationTransactionSuccess;

export async function activateProviderConfiguration(
  database: DatabaseClient['db'],
  providerConfigurationId: string,
  currentUser: CurrentUser,
  options: ActivateProviderConfigurationOptions,
): Promise<ActivateProviderConfigurationResult> {
  const result: ActivationTransactionResult = await database.transaction(async (transaction) => {
    const now = new Date();

    const access = await checkProviderWriteAccess(
      transaction,
      currentUser,
      options.businessWritesAllowed,
    );
    if (access) return access;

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
          embeddingActivationId: null,
          rebuildArticles: [],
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
        embeddingActivationId: null,
        rebuildArticles: [],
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
          embeddingActivationId: currentActivation.id,
          rebuildArticles: [],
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
      embeddingActivationId: activation.id,
      rebuildArticles,
    };
  });

  if (result.status !== 'activated' && result.status !== 'unchanged') {
    return result;
  }

  let embeddingRebuild: EmbeddingRebuildSummary | null = null;
  if (result.embeddingActivationId) {
    const activationId = result.embeddingActivationId;
    for (const article of result.rebuildArticles) {
      await enqueueKnowledgeIndex({
        database,
        knowledgeIndexQueue: options.knowledgeIndexQueue,
        articleId: article.articleId,
        publishedRevision: article.publishedRevision,
        indexSubmissionId: article.indexSubmissionId,
        activationId,
      });
    }
    // Report this activation explicitly so a concurrent switch cannot pair its
    // identity with another activation's article counts. If it was superseded
    // before this read, the live counts belong to the newer activation, so use
    // the count captured by the activation transaction instead.
    embeddingRebuild = await loadEmbeddingRebuildSummary(database, { activationId });
    if (result.status === 'activated' && embeddingRebuild.superseded) {
      const capturedArticleCount = result.rebuildArticles.length;
      embeddingRebuild = {
        ...embeddingRebuild,
        status: capturedArticleCount > 0 ? 'rebuilding' : 'empty',
        totalArticles: capturedArticleCount,
        completedArticles: 0,
        failedArticles: 0,
        superseded: true,
      };
    }
  }

  return {
    status: result.status,
    default: result.default,
    changed: result.changed,
    previousProviderConfigurationId: result.previousProviderConfigurationId,
    embeddingRebuild,
  };
}
