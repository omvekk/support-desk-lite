import { queryOptions } from "@tanstack/react-query";
import { clientEnv } from "@/config/env.client";
import { fetchSupportOverview } from "./requests";

export function supportOverviewQueryKey(userId: string) {
  // Keep the established cache identity for the delivered overview data.
  return ["tickets", userId, "overview"] as const;
}

export function supportOverviewQueryOptions(userId: string) {
  return queryOptions({
    queryKey: supportOverviewQueryKey(userId),
    queryFn: ({ signal }) =>
      fetchSupportOverview(clientEnv.NEXT_PUBLIC_API_URL, signal),
    enabled: Boolean(userId),
    retry: false,
  });
}
