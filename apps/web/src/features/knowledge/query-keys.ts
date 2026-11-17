export const knowledgeCategoryListQueryKey = ["knowledge-categories"] as const;
export const knowledgeArticleListQueryKey = ["knowledge-articles"] as const;
export const knowledgeArticleDetailQueryKey = (
  articleId: string,
  presentation: "management" | "reading" = "management",
) => ["knowledge-article", articleId, presentation] as const;
