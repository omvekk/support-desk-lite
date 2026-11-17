import type { KnowledgePublicationState } from "@repo/contracts";
import type { KnowledgeArticleListFilters } from "./knowledge-article-list-filters";

export type KnowledgeArticleListRequest = {
  page: number;
  pageSize: number;
  publicationState: KnowledgePublicationState;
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
    publicationState: appliedFilters.publicationState,
    ...(trimmedSearch ? { search: trimmedSearch } : {}),
    ...(appliedFilters.categoryId
      ? { categoryId: appliedFilters.categoryId }
      : {}),
  };
}

export function knowledgeArticleFiltersActive(
  appliedFilters: KnowledgeArticleListFilters,
): boolean {
  return (
    appliedFilters.publicationState !== "published" ||
    appliedFilters.search.trim().length > 0 ||
    appliedFilters.categoryId !== null
  );
}
