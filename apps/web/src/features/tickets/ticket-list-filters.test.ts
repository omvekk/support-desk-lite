import { describe, expect, it } from "vitest";
import { ticketListFiltersSchema } from "./ticket-list-filters";

describe("ticket list filters", () => {
  it("normalizes the search term while retaining the selected filters", () => {
    expect(
      ticketListFiltersSchema.parse({
        status: "open",
        category: "technical",
        priority: "high",
        assigneeId: "unassigned",
        search: " SD-1042 ",
      }),
    ).toEqual({
      status: "open",
      category: "technical",
      priority: "high",
      assigneeId: "unassigned",
      search: "SD-1042",
    });
  });

  it("rejects unsupported filter values and overlong searches", () => {
    expect(
      ticketListFiltersSchema.safeParse({
        status: null,
        category: "feature-request",
        priority: null,
        assigneeId: null,
        search: "",
      }).success,
    ).toBe(false);
    expect(
      ticketListFiltersSchema.safeParse({
        status: null,
        category: null,
        priority: null,
        assigneeId: null,
        search: "x".repeat(201),
      }).success,
    ).toBe(false);
  });
});
