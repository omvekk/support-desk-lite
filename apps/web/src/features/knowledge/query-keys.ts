export const knowledgeCategoryListQueryKey = ["knowledge-categories"] as const;
export const knowledgeArticleListQueryKey = ["knowledge-articles"] as const;
export const knowledgeArticleDetailQueryKey = (articleId: string) =>
  ["knowledge-article", articleId] as const;
