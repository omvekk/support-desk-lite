import { clientEnv } from "@/config/env.client";
import { knowledgeCategoryListQueryKey } from "@/features/knowledge/query-keys";
import { fetchKnowledgeCategories } from "@/features/knowledge/requests";

export function knowledgeCategoryListQueryOptions() {
  return {
    queryKey: knowledgeCategoryListQueryKey,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchKnowledgeCategories(clientEnv.NEXT_PUBLIC_API_URL, signal),
  };
}
