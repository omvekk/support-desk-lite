import type { TicketMessageCursor } from "@repo/contracts";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { clientEnv } from "@/config/env.client";
import { ticketListPageSize, ticketQueryKeys } from "./query-keys";
import {
  fetchTicketAssignableAgents,
  fetchTicketDetail,
  fetchTicketList,
  fetchTicketMessages,
} from "./requests";
import {
  type TicketListFilters,
  ticketListFiltersSchema,
} from "./ticket-list-filters";

export function ticketDetailQueryOptions(userId: string, ticketId: string) {
  return queryOptions({
    queryKey: ticketQueryKeys.detail(userId, ticketId),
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
    queryKey: ticketQueryKeys.assignableAgents(userId, ticketId),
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

export function ticketMessagesQueryOptions(userId: string, ticketId: string) {
  return infiniteQueryOptions({
    queryKey: ticketQueryKeys.messages(userId, ticketId),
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

export function ticketListQueryOptions(
  userId: string,
  page: number,
  filters: TicketListFilters,
) {
  const normalizedFilters = ticketListFiltersSchema.parse(filters);
  return queryOptions({
    queryKey: ticketQueryKeys.listNormalized(userId, page, normalizedFilters),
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
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === userId ? previousData : undefined,
    enabled: Boolean(userId),
    retry: false,
  });
}
