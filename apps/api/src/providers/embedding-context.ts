import type { DatabaseClient } from '@repo/db';
import { embeddingActivation, providerConfiguration, providerDefault } from '@repo/db';
import { and, eq, isNull } from 'drizzle-orm';
import { createKnowledgeEmbedder, type KnowledgeEmbedder } from '../knowledge/embedding.js';
import type { ApiKeyCipher } from './api-key-cipher.js';
import { createPublicOutboundFetch } from './public-outbound-fetch.js';

export type ActiveEmbeddingContext = {
  activationId: string;
  providerConfigurationId: string;
  modelId: string;
  baseUrl: string;
  requestDimensions: boolean;
  embed: KnowledgeEmbedder;
};

export type EmbeddingContextDependencies = {
  database: DatabaseClient['db'];
  apiKeyCipher: ApiKeyCipher;
  fetch?: typeof fetch;
  timeoutMs?: number;
};

export type ActiveEmbeddingContextResolution =
  | { status: 'ready'; context: ActiveEmbeddingContext }
  | { status: 'not_configured' }
  | { status: 'unavailable' };

export type ActivationEmbeddingContextResolution =
  | { status: 'ready'; context: ActiveEmbeddingContext }
  | { status: 'stale' }
  | { status: 'unavailable' };

type ActivationRow = {
  activationId: string;
  providerConfigurationId: string;
  modelId: string;
  baseUrl: string;
  requestDimensions: boolean;
  apiKeyEncrypted: string;
};

function buildContext(
  dependencies: EmbeddingContextDependencies,
  row: ActivationRow,
): ActiveEmbeddingContext | null {
  let apiKey: string;
  try {
    apiKey = dependencies.apiKeyCipher.decrypt(row.apiKeyEncrypted, 'embedding');
  } catch {
    return null;
  }

  const embed = createKnowledgeEmbedder({
    apiKey,
    baseURL: row.baseUrl,
    model: row.modelId,
    requestDimensions: row.requestDimensions,
    fetch: dependencies.fetch ?? createPublicOutboundFetch(),
    ...(dependencies.timeoutMs === undefined ? {} : { timeoutMs: dependencies.timeoutMs }),
  });

  return {
    activationId: row.activationId,
    providerConfigurationId: row.providerConfigurationId,
    modelId: row.modelId,
    baseUrl: row.baseUrl,
    requestDimensions: row.requestDimensions,
    embed,
  };
}

function activationSelection() {
  return {
    activationId: embeddingActivation.id,
    providerConfigurationId: embeddingActivation.providerConfigurationId,
    modelId: embeddingActivation.modelId,
    baseUrl: embeddingActivation.baseUrl,
    requestDimensions: embeddingActivation.requestDimensions,
    apiKeyEncrypted: providerConfiguration.apiKeyEncrypted,
  };
}

/**
 * Loads the active Embedding default, its activation, and its configuration
 * once at a retrieval or job boundary. Nothing here is cached between calls,
 * so a later activation applies without restarting the Worker.
 */
export async function loadActiveEmbeddingContext(
  dependencies: EmbeddingContextDependencies,
): Promise<ActiveEmbeddingContextResolution> {
  const [row] = await dependencies.database
    .select(activationSelection())
    .from(providerDefault)
    .innerJoin(
      embeddingActivation,
      and(
        eq(embeddingActivation.id, providerDefault.embeddingActivationId),
        isNull(embeddingActivation.supersededAt),
      ),
    )
    .innerJoin(
      providerConfiguration,
      and(
        eq(providerConfiguration.id, embeddingActivation.providerConfigurationId),
        eq(providerConfiguration.providerType, 'embedding'),
      ),
    )
    .where(
      and(
        eq(providerDefault.providerType, 'embedding'),
        eq(providerDefault.providerConfigurationId, embeddingActivation.providerConfigurationId),
      ),
    )
    .limit(1);

  if (!row) return { status: 'not_configured' };
  const context = buildContext(dependencies, row);
  return context ? { status: 'ready', context } : { status: 'unavailable' };
}

/**
 * Loads the activation captured in an index job payload. Returns `stale`
 * before any provider call when the activation is no longer the current
 * default, so a superseded job cannot publish older vectors.
 */
export async function loadEmbeddingContextForActivation(
  dependencies: EmbeddingContextDependencies,
  activationId: string,
): Promise<ActivationEmbeddingContextResolution> {
  const [row] = await dependencies.database
    .select(activationSelection())
    .from(embeddingActivation)
    .innerJoin(
      providerConfiguration,
      and(
        eq(providerConfiguration.id, embeddingActivation.providerConfigurationId),
        eq(providerConfiguration.providerType, 'embedding'),
      ),
    )
    .where(and(eq(embeddingActivation.id, activationId), isNull(embeddingActivation.supersededAt)))
    .limit(1);

  if (!row) return { status: 'stale' };

  const [activeDefault] = await dependencies.database
    .select({
      providerConfigurationId: providerDefault.providerConfigurationId,
      embeddingActivationId: providerDefault.embeddingActivationId,
    })
    .from(providerDefault)
    .where(eq(providerDefault.providerType, 'embedding'))
    .limit(1);

  if (
    !activeDefault ||
    activeDefault.embeddingActivationId !== activationId ||
    activeDefault.providerConfigurationId !== row.providerConfigurationId
  ) {
    return { status: 'stale' };
  }

  const context = buildContext(dependencies, row);
  return context ? { status: 'ready', context } : { status: 'unavailable' };
}
