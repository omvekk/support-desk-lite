import { clientEnv } from "@/config/env.client";
import {
  knowledgeArticleDetailQueryKey,
  knowledgeArticleListQueryKey,
  knowledgeCategoryListQueryKey,
} from "@/features/knowledge/query-keys";
import {
  fetchKnowledgeArticle,
  fetchKnowledgeArticles,
  fetchKnowledgeCategories,
} from "@/features/knowledge/requests";

export function knowledgeCategoryListQueryOptions() {
  return {
    queryKey: knowledgeCategoryListQueryKey,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchKnowledgeCategories(clientEnv.NEXT_PUBLIC_API_URL, signal),
  };
}

export function knowledgeArticleListQueryOptions() {
  return {
    queryKey: knowledgeArticleListQueryKey,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchKnowledgeArticles(clientEnv.NEXT_PUBLIC_API_URL, signal),
  };
}

export function knowledgeArticleDetailQueryOptions(articleId: string) {
  return {
    queryKey: knowledgeArticleDetailQueryKey(articleId),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchKnowledgeArticle(clientEnv.NEXT_PUBLIC_API_URL, articleId, signal),
  };
}
