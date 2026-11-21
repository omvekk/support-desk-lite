import type { KnowledgeEmbedder } from '../knowledge/embedding.js';
import type { KnowledgeIndexEmbeddingResolver } from '../knowledge/index-worker.js';

/** Deterministic resolver for Worker tests that do not exercise DB activation. */
export function createStaticEmbeddingResolver(
  embed: KnowledgeEmbedder,
): KnowledgeIndexEmbeddingResolver {
  return async () => ({ status: 'ready', embed });
}

export function createUnavailableEmbeddingResolver(
  status: 'stale' | 'unavailable',
): KnowledgeIndexEmbeddingResolver {
  return async () => ({ status });
}
