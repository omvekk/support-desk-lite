import type { KnowledgeArticleListFilters } from "./knowledge-article-list-filters";

export type KnowledgeArticleListRequest = {
  page: number;
  pageSize: number;
  search?: string;
  categoryId?: string;
};

const defaultPageSize = 10;

export function knowledgeArticleListRequest(
  page: number,
  appliedFilters: KnowledgeArticleListFilters,
): KnowledgeArticleListRequest {
  const trimmedSearch = appliedFilters.search.trim();
  return {
    page,
    pageSize: defaultPageSize,
    ...(trimmedSearch ? { search: trimmedSearch } : {}),
    ...(appliedFilters.categoryId
      ? { categoryId: appliedFilters.categoryId }
      : {}),
  };
}

export function knowledgeArticleBrowseActive(
  appliedFilters: KnowledgeArticleListFilters,
): boolean {
  return (
    appliedFilters.search.trim().length > 0 ||
    appliedFilters.categoryId !== null
  );
}
