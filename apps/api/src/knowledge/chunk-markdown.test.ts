import { describe, expect, it } from 'vitest';
import {
  chunkPublicKnowledgeMarkdown,
  estimateTokenCount,
  knowledgeChunkMaximumTokens,
} from './chunk-markdown.js';

const longCjk = '退'.repeat(5000);

describe('chunkPublicKnowledgeMarkdown', () => {
  it('splits whitespace-free long CJK paragraphs under the token ceiling', () => {
    const body = `${longCjk}\n\nSecond paragraph`;
    const chunks = chunkPublicKnowledgeMarkdown({ title: 'Policy', body });
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(estimateTokenCount(chunk.content)).toBeLessThanOrEqual(knowledgeChunkMaximumTokens);
    }
  });

  it('splits short word followed by an oversized token run', () => {
    const body = `前言 ${'中'.repeat(10_000)}`;
    const chunks = chunkPublicKnowledgeMarkdown({ title: 'Policy', body });
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(estimateTokenCount(chunk.content)).toBeLessThanOrEqual(knowledgeChunkMaximumTokens);
    }
  });

  it('keeps chunks under the ceiling when headings and titles are very long', () => {
    const longHeading = 'H'.repeat(4000);
    const chunks = chunkPublicKnowledgeMarkdown({
      title: 'T'.repeat(4000),
      body: `# ${longHeading}\n\nShort body`,
    });
    expect(chunks.length).toBeGreaterThan(0);
    for (const chunk of chunks) {
      expect(estimateTokenCount(chunk.content)).toBeLessThanOrEqual(
        knowledgeChunkMaximumTokens,
      );
    }
  });

  it('keeps mixed heading context on chunked content', () => {
    const chunks = chunkPublicKnowledgeMarkdown({
      title: 'Title',
      body: '# Section\n\nHello world',
    });
    expect(chunks[0]?.sectionContext).toContain('Section');
    expect(chunks[0]?.content).toContain('Hello');
  });
});
