import type { DatabaseClient } from '@repo/db';
import { knowledgeEmbeddingDimensions } from './embedding.js';

export type RetrievedPublicKnowledgeChunk = {
  content: string;
  sectionContext: string;
  distance: number;
};

export const publicKnowledgeRetrievalMaxResults = 5;
/** Calibrated via `verify:knowledge --live`; adjust only with recorded evidence. */
export const publicKnowledgeRetrievalMaxCosineDistance = 0.45;

export function buildTicketRetrievalQueryText(input: {
  subject: string;
  description: string;
}): string {
  return `${input.subject.trim()}\n\n${input.description.trim()}`;
}

export function formatPgvectorLiteral(embedding: number[]): string {
  if (
    embedding.length !== knowledgeEmbeddingDimensions ||
    !embedding.every((value) => typeof value === 'number' && Number.isFinite(value))
  ) {
    throw new Error('Query embedding has unexpected dimensions or values');
  }
  return `[${embedding.join(',')}]`;
}

type RetrievalPool = Pick<DatabaseClient, 'pool'>;

type RetrievalOptions = {
  maxDistance?: number;
  limit?: number;
};

export async function retrieveEligiblePublicKnowledgeChunks(
  database: RetrievalPool,
  activeActivationId: string,
  queryEmbedding: number[],
  options: RetrievalOptions = {},
): Promise<RetrievedPublicKnowledgeChunk[]> {
  const maxDistance = options.maxDistance ?? publicKnowledgeRetrievalMaxCosineDistance;
  const limit = options.limit ?? publicKnowledgeRetrievalMaxResults;
  const vectorLiteral = formatPgvectorLiteral(queryEmbedding);

  const result = await database.pool.query<{
    content: string;
    section_context: string;
    distance: string;
  }>(
    `SELECT
      kc.content AS content,
      kc.section_context AS section_context,
      (kc.embedding <=> $1::vector) AS distance
    FROM knowledge_chunk kc
    INNER JOIN knowledge_article ka ON ka.id = kc.article_id
    WHERE ka.publication_state = 'published'
      AND ka.published_visibility = 'public'
      AND ka.index_state = 'available'
      AND ka.published_revision IS NOT NULL
      AND ka.index_submission_id IS NOT NULL
      AND ka.index_activation_id = $4
      AND kc.activation_id = $4
      AND kc.published_revision = ka.published_revision
      AND kc.index_submission_id = ka.index_submission_id
      AND (kc.embedding <=> $1::vector) <= $2
    ORDER BY kc.embedding <=> $1::vector
    LIMIT $3`,
    [vectorLiteral, maxDistance, limit, activeActivationId],
  );

  return result.rows.map((row) => ({
    content: row.content,
    sectionContext: row.section_context,
    distance: Number(row.distance),
  }));
}
