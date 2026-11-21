import type { EmbeddingRebuildStatus, EmbeddingRebuildSummary } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { embeddingActivation, knowledgeArticle, providerDefault } from '@repo/db';
import { and, eq, isNull, sql } from 'drizzle-orm';

function affectedArticleCondition() {
  return and(
    eq(knowledgeArticle.publicationState, 'published'),
    eq(knowledgeArticle.publishedVisibility, 'public'),
    sql`${knowledgeArticle.publishedRevision} IS NOT NULL`,
    sql`${knowledgeArticle.publishedTitle} IS NOT NULL`,
    sql`${knowledgeArticle.publishedBody} IS NOT NULL`,
  );
}

function deriveStatus(
  configured: boolean,
  totalArticles: number,
  completedArticles: number,
  failedArticles: number,
): EmbeddingRebuildStatus {
  if (!configured) return 'not_configured';
  if (totalArticles === 0) return 'empty';
  if (totalArticles - completedArticles - failedArticles > 0) return 'rebuilding';
  if (failedArticles > 0) return 'completed_with_failures';
  return 'completed';
}

/**
 * Derives the active rebuild summary from current article rows instead of
 * counters, so publish, retry, archive, and overlapping activations cannot
 * drift. Per-article status and retry remain in the Knowledge workflow.
 *
 * Activation responses pass their transaction's activation id so the default
 * identity and article counts always describe the same activation. The whole
 * read runs in one repeatable-read snapshot; separate statements could
 * otherwise pair one activation's identity with another's counts.
 */
export async function loadEmbeddingRebuildSummary(
  database: DatabaseClient['db'],
  options: { activationId?: string } = {},
): Promise<EmbeddingRebuildSummary> {
  return database.transaction(
    async (transaction) => {
      const [active] = options.activationId
        ? await transaction
            .select({
              activationId: embeddingActivation.id,
              providerConfigurationId: embeddingActivation.providerConfigurationId,
              activatedAt: embeddingActivation.activatedAt,
              supersededAt: embeddingActivation.supersededAt,
            })
            .from(embeddingActivation)
            .where(eq(embeddingActivation.id, options.activationId))
            .limit(1)
        : await transaction
            .select({
              activationId: embeddingActivation.id,
              providerConfigurationId: embeddingActivation.providerConfigurationId,
              activatedAt: embeddingActivation.activatedAt,
              supersededAt: embeddingActivation.supersededAt,
            })
            .from(providerDefault)
            .innerJoin(
              embeddingActivation,
              and(
                eq(embeddingActivation.id, providerDefault.embeddingActivationId),
                isNull(embeddingActivation.supersededAt),
              ),
            )
            .where(
              and(
                eq(providerDefault.providerType, 'embedding'),
                eq(
                  providerDefault.providerConfigurationId,
                  embeddingActivation.providerConfigurationId,
                ),
              ),
            )
            .limit(1);

      const [eligible] = await transaction
        .select({ value: sql<string>`count(*)` })
        .from(knowledgeArticle)
        .where(affectedArticleCondition());
      const eligibleArticleCount = Number(eligible?.value ?? 0);

      if (!active) {
        return {
          activationId: null,
          providerConfigurationId: null,
          status: 'not_configured',
          totalArticles: 0,
          completedArticles: 0,
          failedArticles: 0,
          superseded: false,
          eligibleArticleCount,
          activatedAt: null,
        };
      }

      const [counts] = await transaction
        .select({
          total: sql<string>`count(*) filter (where ${knowledgeArticle.indexActivationId} = ${active.activationId})`,
          completed: sql<string>`count(*) filter (where ${knowledgeArticle.indexActivationId} = ${active.activationId} and ${knowledgeArticle.indexState} = 'available')`,
          failed: sql<string>`count(*) filter (where ${knowledgeArticle.indexActivationId} = ${active.activationId} and ${knowledgeArticle.indexState} = 'failed')`,
        })
        .from(knowledgeArticle)
        .where(affectedArticleCondition());

      const totalArticles = Number(counts?.total ?? 0);
      const completedArticles = Number(counts?.completed ?? 0);
      const failedArticles = Number(counts?.failed ?? 0);

      return {
        activationId: active.activationId,
        providerConfigurationId: active.providerConfigurationId,
        status: deriveStatus(true, totalArticles, completedArticles, failedArticles),
        totalArticles,
        completedArticles,
        failedArticles,
        superseded: active.supersededAt !== null,
        eligibleArticleCount,
        activatedAt: active.activatedAt.toISOString(),
      };
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  );
}
