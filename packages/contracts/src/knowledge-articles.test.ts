import { describe, expect, it } from 'vitest';
import { knowledgeArticleListQuerySchema } from './knowledge-articles.js';

describe('knowledgeArticleListQuerySchema', () => {
  it('defaults pagination for staff browsing', () => {
    expect(knowledgeArticleListQuerySchema.parse({})).toEqual({ page: 1, pageSize: 10 });
  });
});
