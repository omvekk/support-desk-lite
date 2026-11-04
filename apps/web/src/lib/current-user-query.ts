import { queryOptions } from "@tanstack/react-query";
import { clientEnv } from "@/config/env.client";
import { currentUserQueryKey } from "@/lib/account-cache";
import { fetchCurrentUser } from "@/lib/api-client";

export function currentUserQueryOptions() {
  return queryOptions({
    queryKey: currentUserQueryKey,
    queryFn: ({ signal }) =>
      fetchCurrentUser(clientEnv.NEXT_PUBLIC_API_URL, signal),
    staleTime: 30_000,
  });
}
