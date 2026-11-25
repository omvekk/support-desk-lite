import type { AgentAccountList, AgentAccountListQuery } from "@repo/contracts";
import { agentAccountListSuccessResponseSchema } from "@repo/contracts";
import { requestWithApiClient } from "@/lib/api/http-client";

export function fetchAgentAccounts(
  baseUrl: string,
  query: AgentAccountListQuery,
  signal?: AbortSignal,
) {
  return requestWithApiClient<AgentAccountList>(
    baseUrl,
    (client) =>
      client.api.v1.agents.$get(
        {
          query: {
            status: query.status,
            ...(query.search ? { search: query.search } : {}),
          },
        },
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    agentAccountListSuccessResponseSchema,
  );
}
