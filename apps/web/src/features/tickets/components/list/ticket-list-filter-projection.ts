import type { UserRole } from "@repo/contracts";
import type { TicketListFilters } from "../../ticket-list-filters";

/**
 * Project the applied filters onto the filters a role may request. The API
 * remains the authorization authority; this only avoids sending staff-only
 * filters from views that do not offer them. Customers keep status and search,
 * Agents additionally keep category and priority, and Admins keep everything.
 */
export function ticketListRequestFilters(
  role: UserRole | undefined,
  appliedFilters: TicketListFilters,
): TicketListFilters {
  if (role === "customer") {
    return {
      ...appliedFilters,
      category: null,
      priority: null,
      assigneeId: null,
    };
  }
  if (role === "agent") {
    return { ...appliedFilters, assigneeId: null };
  }
  return appliedFilters;
}
