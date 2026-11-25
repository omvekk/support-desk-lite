import type { AgentAccountListQuery } from "@repo/contracts";
import { queryOptions } from "@tanstack/react-query";
import { clientEnv } from "@/config/env.client";
import { fetchAgentAccounts } from "@/features/agents/requests";

export const agentAccountListQueryKey = ["agent-account-list"] as const;

export function agentAccountListQueryOptions(
  accountId: string,
  query: AgentAccountListQuery,
) {
  return queryOptions({
    queryKey: [...agentAccountListQueryKey, accountId, query] as const,
    queryFn: ({ signal }) =>
      fetchAgentAccounts(clientEnv.NEXT_PUBLIC_API_URL, query, signal),
  });
}
