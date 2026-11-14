import type { QueryClient } from "@tanstack/react-query";
import {
  emptyTicketListFilters,
  type TicketListFilters,
  ticketListFiltersSchema,
} from "./ticket-list-filters";

export const ticketListPageSize = 10;

/**
 * Cache identity stays rooted at the signed-in user so that an account change
 * can never read another user's tickets. Callers use these named operations
 * instead of reconstructing key prefixes or slicing positional arrays.
 */
export const ticketQueryKeys = {
  lists: (userId: string) => ["tickets", userId, "list"] as const,
  list: (userId: string, page: number, filters: TicketListFilters | null) =>
    ticketQueryKeys.listNormalized(
      userId,
      page,
      ticketListFiltersSchema.parse(filters ?? emptyTicketListFilters()),
    ),
  /**
   * For callers that already parsed the filters. Public callers can keep using
   * `list()` with raw or null input; both produce the same key identity.
   */
  listNormalized: (userId: string, page: number, filters: TicketListFilters) =>
    [
      "tickets",
      userId,
      "list",
      {
        page,
        pageSize: ticketListPageSize,
        ...filters,
      },
    ] as const,
  detail: (userId: string, ticketId: string) =>
    ["tickets", userId, "detail", ticketId] as const,
  messages: (userId: string, ticketId: string) =>
    ["tickets", userId, "messages", ticketId] as const,
  assignableAgents: (userId: string, ticketId: string) =>
    ["tickets", userId, "assignable-agents", ticketId] as const,
};

export function invalidateTicketLists(
  queryClient: QueryClient,
  userId: string,
): Promise<void> {
  return queryClient.invalidateQueries({
    queryKey: ticketQueryKeys.lists(userId),
  });
}

export async function invalidateTicketData(
  queryClient: QueryClient,
  userId: string,
  ticketId: string,
): Promise<void> {
  const invalidations = [
    queryClient.invalidateQueries({
      queryKey: ticketQueryKeys.detail(userId, ticketId),
    }),
    queryClient.invalidateQueries({
      queryKey: ticketQueryKeys.messages(userId, ticketId),
    }),
  ];
  if (userId) {
    invalidations.push(invalidateTicketLists(queryClient, userId));
  }
  await Promise.all(invalidations);
}
