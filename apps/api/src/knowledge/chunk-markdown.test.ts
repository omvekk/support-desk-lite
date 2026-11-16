import { describe, expect, it } from 'vitest';
import { chunkPublicKnowledgeMarkdown, estimateTokenCount } from './chunk-markdown.js';

describe('chunkPublicKnowledgeMarkdown', () => {
  it('includes title and section context in deterministic chunks', () => {
    const chunks = chunkPublicKnowledgeMarkdown({
      title: 'Billing FAQ',
      body: '# Refunds\n\nRefunds take seven days.\n\n## Exceptions\n\nEnterprise plans differ.',
    });

    expect(chunks.length).toBeGreaterThanOrEqual(1);
    expect(chunks[0]?.sectionContext).toContain('Billing FAQ');
    expect(chunks[0]?.content).toContain('Billing FAQ');
    expect(chunks.map((chunk) => chunk.ordinal)).toEqual(chunks.map((_, index) => index));
  });

  it('splits oversized sections instead of exceeding the approximate maximum', () => {
    const paragraph = 'word '.repeat(900);
    const chunks = chunkPublicKnowledgeMarkdown({
      title: 'Long guide',
      body: `# Setup\n\n${paragraph}`,
    });

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(estimateTokenCount(chunk.content)).toBeLessThanOrEqual(850);
    }
  });
});
