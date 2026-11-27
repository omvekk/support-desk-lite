import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { clientEnv } from "@/config/env.client";
import { isKnowledgeArticleManagement } from "@/features/knowledge/knowledge-article-guards";
import type { KnowledgeArticleListRequest } from "@/features/knowledge/knowledge-article-list-request";
import {
  knowledgeArticleDetailQueryKey,
  knowledgeArticleListQueryKey,
  knowledgeCategoryListQueryKey,
} from "@/features/knowledge/query-keys";
import {
  fetchKnowledgeArticle,
  fetchKnowledgeArticlesForAdmin,
  fetchKnowledgeArticlesForStaff,
  fetchKnowledgeCategories,
} from "@/features/knowledge/requests";

export function knowledgeCategoryListQueryOptions(accountId: string) {
  return {
    queryKey: [...knowledgeCategoryListQueryKey, accountId] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchKnowledgeCategories(clientEnv.NEXT_PUBLIC_API_URL, signal),
  };
}

export function knowledgeArticleAdminListQueryOptions(
  accountId: string,
  request: KnowledgeArticleListRequest,
) {
  return {
    queryKey: [
      ...knowledgeArticleListQueryKey,
      accountId,
      "admin",
      request,
    ] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchKnowledgeArticlesForAdmin(
        clientEnv.NEXT_PUBLIC_API_URL,
        request,
        signal,
      ),
    placeholderData: keepPreviousData,
  };
}

export function knowledgeArticleStaffListQueryOptions(
  accountId: string,
  request: KnowledgeArticleListRequest,
) {
  return {
    queryKey: [
      ...knowledgeArticleListQueryKey,
      accountId,
      "staff",
      request,
    ] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchKnowledgeArticlesForStaff(
        clientEnv.NEXT_PUBLIC_API_URL,
        request,
        signal,
      ),
    placeholderData: keepPreviousData,
  };
}

export function knowledgeArticleDetailQueryOptions(
  articleId: string,
  presentation: "management" | "reading" = "management",
  pollIndexing = false,
) {
  return queryOptions({
    queryKey: knowledgeArticleDetailQueryKey(articleId, presentation),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchKnowledgeArticle(
        clientEnv.NEXT_PUBLIC_API_URL,
        articleId,
        signal,
        presentation === "management" ? undefined : presentation,
      ),
    refetchInterval: (query) => {
      const article = query.state.data;
      if (
        !pollIndexing ||
        presentation !== "management" ||
        !article ||
        !isKnowledgeArticleManagement(article)
      ) {
        return false;
      }
      const status = article.indexing.status;
      return status === "pending" || status === "processing" ? 3000 : false;
    },
    refetchIntervalInBackground: true,
  });
}
