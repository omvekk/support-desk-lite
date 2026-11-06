import { describe, expect, it } from "vitest";
import { emptyTicketListFilters } from "../../ticket-list-filters";
import { ticketListRequestFilters } from "./ticket-list-filter-projection";

const applied = {
  ...emptyTicketListFilters(),
  status: "open" as const,
  category: "technical" as const,
  priority: "high" as const,
  assigneeId: "agent-1",
  search: "SD-1042",
};

describe("ticket list request filter projection", () => {
  it("drops staff-only filters for customers", () => {
    expect(ticketListRequestFilters("customer", applied)).toEqual({
      ...applied,
      category: null,
      priority: null,
      assigneeId: null,
    });
  });

  it("drops the admin assignee filter for agents", () => {
    expect(ticketListRequestFilters("agent", applied)).toEqual({
      ...applied,
      assigneeId: null,
    });
  });

  it("keeps every applied filter for admins and unknown roles", () => {
    expect(ticketListRequestFilters("admin", applied)).toEqual(applied);
    expect(ticketListRequestFilters(undefined, applied)).toEqual(applied);
  });

  it("does not mutate the applied filters it projects", () => {
    const snapshot = { ...applied };
    ticketListRequestFilters("customer", applied);
    ticketListRequestFilters("agent", applied);
    expect(applied).toEqual(snapshot);
  });
});
