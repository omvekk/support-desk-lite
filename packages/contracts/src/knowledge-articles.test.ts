import { describe, expect, it } from 'vitest';
import { knowledgeArticleListQuerySchema } from './knowledge-articles.js';

describe('knowledgeArticleListQuerySchema', () => {
  it('defaults pagination for staff browsing', () => {
    expect(knowledgeArticleListQuerySchema.parse({})).toEqual({ page: 1, pageSize: 10 });
  });

  it('rejects oversized search terms', () => {
    expect(knowledgeArticleListQuerySchema.safeParse({ search: 'x'.repeat(201) }).success).toBe(
      false,
    );
  });

  it('trims search and accepts category with pagination', () => {
    expect(
      knowledgeArticleListQuerySchema.parse({
        search: ' refund ',
        categoryId: '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
        page: '2',
        pageSize: '5',
      }),
    ).toEqual({
      search: 'refund',
      categoryId: '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
      page: 2,
      pageSize: 5,
    });
  });
});
