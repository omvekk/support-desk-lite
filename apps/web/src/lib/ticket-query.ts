import type { TicketMessageCursor } from "@repo/contracts";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { clientEnv } from "@/config/env.client";
import {
  fetchSupportOverview,
  fetchTicketAssignableAgents,
  fetchTicketDetail,
  fetchTicketList,
  fetchTicketMessages,
} from "@/lib/api-client";
import {
  type TicketListFilters,
  ticketListFiltersSchema,
} from "./ticket-list-filters";
import { ticketListPageSize, ticketListQueryKey } from "./ticket-query-key";

export function ticketDetailQueryKey(userId: string, ticketId: string) {
  return ["tickets", userId, "detail", ticketId] as const;
}

export function ticketDetailQueryOptions(userId: string, ticketId: string) {
  return queryOptions({
    queryKey: ticketDetailQueryKey(userId, ticketId),
    queryFn: ({ signal }) =>
      fetchTicketDetail(clientEnv.NEXT_PUBLIC_API_URL, ticketId, signal),
    enabled: Boolean(userId && ticketId),
    refetchInterval: (query) => {
      const data = query.state.data;
      const unfinishedAnalysis =
        data &&
        data.viewerRole !== "customer" &&
        data.analysis !== null &&
        (data.analysis.status === "pending" ||
          data.analysis.status === "processing");
      return unfinishedAnalysis ? 1500 : 15_000;
    },
    retry: false,
  });
}

export function ticketAssignableAgentsQueryOptions(
  userId: string,
  ticketId: string,
  enabled: boolean,
) {
  return queryOptions({
    queryKey: ["tickets", userId, "assignable-agents", ticketId] as const,
    queryFn: ({ signal }) =>
      fetchTicketAssignableAgents(
        clientEnv.NEXT_PUBLIC_API_URL,
        ticketId,
        signal,
      ),
    enabled: Boolean(userId && ticketId && enabled),
    retry: false,
  });
}

export function ticketMessagesQueryKey(userId: string, ticketId: string) {
  return ["tickets", userId, "messages", ticketId] as const;
}

export function ticketMessagesQueryOptions(userId: string, ticketId: string) {
  return infiniteQueryOptions({
    queryKey: ticketMessagesQueryKey(userId, ticketId),
    queryFn: ({ pageParam, signal }) =>
      fetchTicketMessages(
        clientEnv.NEXT_PUBLIC_API_URL,
        ticketId,
        {
          limit: "50",
          ...(pageParam
            ? {
                beforeCreatedAt: pageParam.createdAt,
                beforeId: pageParam.id,
              }
            : {}),
        },
        signal,
      ),
    initialPageParam: null as TicketMessageCursor | null,
    getNextPageParam: (page) => page.page.nextCursor ?? undefined,
    enabled: Boolean(userId && ticketId),
    refetchInterval: 15_000,
    retry: false,
  });
}

export { ticketListQueryKey } from "./ticket-query-key";

export function ticketListQueryOptions(
  userId: string,
  page: number,
  filters: TicketListFilters,
) {
  const normalizedFilters = ticketListFiltersSchema.parse(filters);
  return queryOptions({
    queryKey: ticketListQueryKey(userId, page, normalizedFilters),
    queryFn: ({ signal }) =>
      fetchTicketList(
        clientEnv.NEXT_PUBLIC_API_URL,
        {
          page: String(page),
          pageSize: String(ticketListPageSize),
          ...(normalizedFilters.status
            ? { status: normalizedFilters.status }
            : {}),
          ...(normalizedFilters.category
            ? { category: normalizedFilters.category }
            : {}),
          ...(normalizedFilters.priority
            ? { priority: normalizedFilters.priority }
            : {}),
          ...(normalizedFilters.assigneeId
            ? { assigneeId: normalizedFilters.assigneeId }
            : {}),
          ...(normalizedFilters.search
            ? { search: normalizedFilters.search }
            : {}),
        },
        signal,
      ),
    enabled: Boolean(userId),
    retry: false,
  });
}

export function supportOverviewQueryKey(userId: string) {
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
