import type { TicketList } from "@repo/contracts";
import type { TicketListFilters } from "../../ticket-list-filters";

export type TicketCountSnapshot = {
  identityKey: string;
  filterScopeKey: string;
  counts: TicketList["counts"];
};

export type TicketListSnapshot = {
  identityKey: string;
  filterScopeKey: string;
  data: TicketList;
};

/**
 * Status is deliberately excluded: counts describe every status for the
 * current search/category/priority/assignee scope and stay visible while a
 * status-filtered page loads.
 */
export function ticketCountFilterScopeKey(filters: TicketListFilters) {
  return JSON.stringify({
    category: filters.category,
    priority: filters.priority,
    assigneeId: filters.assigneeId,
    search: filters.search,
  });
}

/**
 * Status is deliberately excluded for the same reason as counts, so the
 * previous result stays readable during a status transition. Page is part of
 * the scope because each page is a distinct result snapshot.
 */
export function ticketListFilterScopeKey(
  page: number,
  filters: TicketListFilters,
) {
  return JSON.stringify({
    page,
    category: filters.category,
    priority: filters.priority,
    assigneeId: filters.assigneeId,
    search: filters.search,
  });
}
