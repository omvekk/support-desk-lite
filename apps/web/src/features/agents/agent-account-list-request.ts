import type { AgentAccountListQuery } from "@repo/contracts";

export type AgentAccountListFilters = {
  search: string;
  status: AgentAccountListQuery["status"];
};

export const emptyAgentAccountListFilters: AgentAccountListFilters = {
  search: "",
  status: "all",
};

export function agentAccountListRequest(
  filters: AgentAccountListFilters,
): AgentAccountListQuery {
  const search = filters.search.trim();
  return {
    status: filters.status,
    ...(search ? { search } : {}),
  };
}
