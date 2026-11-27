import { describe, expect, it } from 'vitest';
import { knowledgeEmbeddingDimensions } from './embedding.js';
import {
  assertValidQueryEmbedding,
  buildTicketRetrievalQueryText,
  publicKnowledgeRetrievalMaxResults,
} from './retrieve-public-knowledge-chunks.js';

describe('public knowledge retrieval helpers', () => {
  it('builds a stable ticket query string from subject and description', () => {
    expect(
      buildTicketRetrievalQueryText({
        subject: ' Export issue ',
        description: ' Filter fails ',
      }),
    ).toBe('Export issue\n\nFilter fails');
  });

  it('validates query vectors before building the retrieval query', () => {
    const vector = Array.from(
      { length: knowledgeEmbeddingDimensions },
      (_, index) => index * 0.001,
    );
    expect(() => assertValidQueryEmbedding(vector)).not.toThrow();
    expect(() => assertValidQueryEmbedding([1, 2, 3])).toThrow(/dimensions/);
    expect(() =>
      assertValidQueryEmbedding(
        Array.from({ length: knowledgeEmbeddingDimensions }, () => Number.NaN),
      ),
    ).toThrow(/dimensions/);
  });

  it('caps qualifying chunk count at five', () => {
    expect(publicKnowledgeRetrievalMaxResults).toBe(5);
  });
});
