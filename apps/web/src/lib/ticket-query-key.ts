import {
  emptyTicketListFilters,
  type TicketListFilters,
  ticketListFiltersSchema,
} from "./ticket-list-filters";

export const ticketListPageSize = 10;

export function ticketListQueryKey(
  userId: string,
  page: number,
  filters: TicketListFilters | null,
) {
  const normalizedFilters = ticketListFiltersSchema.parse(
    filters ?? emptyTicketListFilters(),
  );
  return [
    "tickets",
    userId,
    "list",
    {
      page,
      pageSize: ticketListPageSize,
      ...normalizedFilters,
    },
  ] as const;
}
