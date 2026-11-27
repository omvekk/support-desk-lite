import { type DatabaseClient, knowledgeArticle, knowledgeChunk } from '@repo/db';
import { and, cosineDistance, eq, isNotNull, lte } from 'drizzle-orm';
import { knowledgeEmbeddingDimensions } from './embedding.js';

export type RetrievedPublicKnowledgeChunk = {
  content: string;
  sectionContext: string;
  distance: number;
};

export const publicKnowledgeRetrievalMaxResults = 5;
/**
 * Tentative cosine-distance ceiling for public Knowledge retrieval.
 *
 * This is the default pending separately authorized live calibration. Knowledge
 * RAG Ticket 10 records the threshold as awaiting live distance data; it is not
 * a calibrated value for the current model or any other Embedding model.
 * Distance distributions are model-specific, no code-level guarantee ties this
 * value to the active model, and the API does not infer or override it per
 * model. Adjust only with recorded evidence.
 */
export const publicKnowledgeRetrievalMaxCosineDistance = 0.45;

export function buildTicketRetrievalQueryText(input: {
  subject: string;
  description: string;
}): string {
  return `${input.subject.trim()}\n\n${input.description.trim()}`;
}

export function assertValidQueryEmbedding(embedding: number[]): void {
  if (
    embedding.length !== knowledgeEmbeddingDimensions ||
    !embedding.every((value) => typeof value === 'number' && Number.isFinite(value))
  ) {
    throw new Error('Query embedding has unexpected dimensions or values');
  }
}

type RetrievalDatabase = Pick<DatabaseClient, 'db'>;

type RetrievalOptions = {
  maxDistance?: number;
  limit?: number;
};

export async function retrieveEligiblePublicKnowledgeChunks(
  database: RetrievalDatabase,
  activeActivationId: string,
  queryEmbedding: number[],
  options: RetrievalOptions = {},
): Promise<RetrievedPublicKnowledgeChunk[]> {
  const maxDistance = options.maxDistance ?? publicKnowledgeRetrievalMaxCosineDistance;
  const limit = options.limit ?? publicKnowledgeRetrievalMaxResults;
  assertValidQueryEmbedding(queryEmbedding);
  const distance = cosineDistance(knowledgeChunk.embedding, queryEmbedding);
  const rows = await database.db
    .select({
      content: knowledgeChunk.content,
      sectionContext: knowledgeChunk.sectionContext,
      distance,
    })
    .from(knowledgeChunk)
    .innerJoin(knowledgeArticle, eq(knowledgeArticle.id, knowledgeChunk.articleId))
    .where(
      and(
        eq(knowledgeArticle.publicationState, 'published'),
        eq(knowledgeArticle.publishedVisibility, 'public'),
        eq(knowledgeArticle.indexState, 'available'),
        isNotNull(knowledgeArticle.publishedRevision),
        isNotNull(knowledgeArticle.indexSubmissionId),
        eq(knowledgeArticle.indexActivationId, activeActivationId),
        eq(knowledgeChunk.activationId, activeActivationId),
        eq(knowledgeChunk.publishedRevision, knowledgeArticle.publishedRevision),
        eq(knowledgeChunk.indexSubmissionId, knowledgeArticle.indexSubmissionId),
        lte(distance, maxDistance),
      ),
    )
    .orderBy(distance)
    .limit(limit);

  return rows.map((row) => ({
    content: row.content,
    sectionContext: row.sectionContext,
    distance: Number(row.distance),
  }));
}
