import { describe, expect, it } from "vitest";
import { emptyTicketListFilters } from "../../ticket-list-filters";
import {
  ticketCountFilterScopeKey,
  ticketListFilterScopeKey,
} from "./ticket-list-snapshot-keys";

const filtered = {
  ...emptyTicketListFilters(),
  status: "open" as const,
  category: "technical" as const,
  priority: "high" as const,
  assigneeId: "agent-1",
  search: "SD-1042",
};

describe("ticket list snapshot scope keys", () => {
  it("keeps the selected status out of both count and result scopes", () => {
    const closed = { ...filtered, status: "closed" as const };

    expect(ticketCountFilterScopeKey(closed)).toBe(
      ticketCountFilterScopeKey(filtered),
    );
    expect(ticketListFilterScopeKey(2, closed)).toBe(
      ticketListFilterScopeKey(2, filtered),
    );
  });

  it("builds the result scope from page and the four shared filters", () => {
    expect(
      JSON.parse(
        ticketListFilterScopeKey(3, { ...filtered, status: "closed" }),
      ),
    ).toEqual({
      page: 3,
      category: "technical",
      priority: "high",
      assigneeId: "agent-1",
      search: "SD-1042",
    });
    expect(
      JSON.parse(ticketCountFilterScopeKey({ ...filtered, status: "closed" })),
    ).toEqual({
      category: "technical",
      priority: "high",
      assigneeId: "agent-1",
      search: "SD-1042",
    });
  });

  it("distinguishes the filters shared by counts and results", () => {
    for (const update of [
      { category: "billing" as const },
      { priority: "low" as const },
      { assigneeId: "unassigned" },
      { search: "SD-1041" },
    ]) {
      const changed = { ...filtered, ...update };
      expect(ticketCountFilterScopeKey(changed)).not.toBe(
        ticketCountFilterScopeKey(filtered),
      );
      expect(ticketListFilterScopeKey(1, changed)).not.toBe(
        ticketListFilterScopeKey(1, filtered),
      );
    }
  });
});
