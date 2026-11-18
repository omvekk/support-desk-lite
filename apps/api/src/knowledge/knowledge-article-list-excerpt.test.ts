import { describe, expect, test } from 'vitest';
import { excerptFromMarkdownBody } from './knowledge-article-list-excerpt.js';

describe('excerptFromMarkdownBody', () => {
  test('strips markdown markers and truncates long text', () => {
    const body = `## Title\n\n${'word '.repeat(40)}`;
    const excerpt = excerptFromMarkdownBody(body);
    expect(excerpt.endsWith('…')).toBe(true);
    expect(excerpt).not.toContain('#');
  });

  test('returns empty string for blank body', () => {
    expect(excerptFromMarkdownBody('   ')).toBe('');
  });
});
