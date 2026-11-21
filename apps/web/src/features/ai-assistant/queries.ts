import type { EmbeddingRebuildSummary } from "@repo/contracts";
import { queryOptions } from "@tanstack/react-query";
import { clientEnv } from "@/config/env.client";
import {
  embeddingRebuildSummaryQueryKeyFor,
  providerConfigurationListQueryKeyFor,
} from "./query-keys";
import {
  fetchEmbeddingRebuildSummary,
  fetchProviderConfigurations,
} from "./requests";

export function providerConfigurationListQueryOptions(accountId: string) {
  return queryOptions({
    queryKey: providerConfigurationListQueryKeyFor(accountId),
    queryFn: ({ signal }) =>
      fetchProviderConfigurations(clientEnv.NEXT_PUBLIC_API_URL, signal),
  });
}

function rebuildSummaryRefetchInterval(query: {
  state: { data?: EmbeddingRebuildSummary };
}): number | false {
  return query.state.data?.status === "rebuilding" ? 3_000 : false;
}

export function embeddingRebuildSummaryQueryOptions(accountId: string) {
  return queryOptions({
    queryKey: embeddingRebuildSummaryQueryKeyFor(accountId),
    queryFn: ({ signal }) =>
      fetchEmbeddingRebuildSummary(clientEnv.NEXT_PUBLIC_API_URL, signal),
    refetchInterval: rebuildSummaryRefetchInterval,
  });
}
