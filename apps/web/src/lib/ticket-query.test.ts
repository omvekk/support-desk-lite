import { describe, expect, it } from "vitest";
import { ticketListQueryKey } from "./ticket-query-key";

describe("ticket list query keys", () => {
  it("keys cached pages by user, status, category, priority, assignee, and search", () => {
    expect(
      ticketListQueryKey("user-1", 2, {
        status: "open",
        category: "technical",
        priority: "high",
        assigneeId: "agent-1",
        search: " SD-1042 ",
      }),
    ).toEqual([
      "tickets",
      "user-1",
      "list",
      {
        page: 2,
        pageSize: 10,
        status: "open",
        category: "technical",
        priority: "high",
        assigneeId: "agent-1",
        search: "SD-1042",
      },
    ]);
  });

  it("supports the legacy null filter key used by mutation invalidation", () => {
    expect(ticketListQueryKey("user-1", 1, null)).toEqual([
      "tickets",
      "user-1",
      "list",
      {
        page: 1,
        pageSize: 10,
        status: null,
        category: null,
        priority: null,
        assigneeId: null,
        search: "",
      },
    ]);
  });
});
