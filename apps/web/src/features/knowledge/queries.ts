import type { UserRole } from "@repo/contracts";
import { clientEnv } from "@/config/env.client";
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

export function knowledgeCategoryListQueryOptions() {
  return {
    queryKey: knowledgeCategoryListQueryKey,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchKnowledgeCategories(clientEnv.NEXT_PUBLIC_API_URL, signal),
  };
}

export function knowledgeArticleAdminListQueryOptions() {
  return {
    queryKey: [...knowledgeArticleListQueryKey, "admin"] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchKnowledgeArticlesForAdmin(clientEnv.NEXT_PUBLIC_API_URL, signal),
  };
}

export function knowledgeArticleStaffListQueryOptions() {
  return {
    queryKey: [...knowledgeArticleListQueryKey, "staff"] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchKnowledgeArticlesForStaff(clientEnv.NEXT_PUBLIC_API_URL, signal),
  };
}

/** @deprecated Use role-specific list query options instead. */
export function knowledgeArticleListQueryOptions(role?: UserRole) {
  return role === "admin"
    ? knowledgeArticleAdminListQueryOptions()
    : knowledgeArticleStaffListQueryOptions();
}

export function knowledgeArticleDetailQueryOptions(articleId: string) {
  return {
    queryKey: knowledgeArticleDetailQueryKey(articleId),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchKnowledgeArticle(clientEnv.NEXT_PUBLIC_API_URL, articleId, signal),
  };
}
