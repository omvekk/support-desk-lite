import { describe, expect, it } from "vitest";
import { ticketQueryKeys } from "./query-keys";

describe("ticket list query keys", () => {
  it("keys cached pages by user, status, category, priority, assignee, and search", () => {
    expect(
      ticketQueryKeys.list("user-1", 2, {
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

  it("accepts already-normalized filters without changing key identity", () => {
    expect(
      ticketQueryKeys.listNormalized("user-1", 2, {
        status: "open",
        category: "technical",
        priority: "high",
        assigneeId: "agent-1",
        search: "SD-1042",
      }),
    ).toEqual(
      ticketQueryKeys.list("user-1", 2, {
        status: "open",
        category: "technical",
        priority: "high",
        assigneeId: "agent-1",
        search: " SD-1042 ",
      }),
    );
  });

  it("supports the legacy null filter key used by mutation invalidation", () => {
    expect(ticketQueryKeys.list("user-1", 1, null)).toEqual([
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

describe("ticket query identity", () => {
  it("isolates ticket reads by user and ticket resource", () => {
    expect(ticketQueryKeys.detail("user-1", "ticket-1")).toEqual([
      "tickets",
      "user-1",
      "detail",
      "ticket-1",
    ]);
    expect(ticketQueryKeys.messages("user-1", "ticket-1")).toEqual([
      "tickets",
      "user-1",
      "messages",
      "ticket-1",
    ]);
    expect(ticketQueryKeys.assignableAgents("user-1", "ticket-1")).toEqual([
      "tickets",
      "user-1",
      "assignable-agents",
      "ticket-1",
    ]);
    expect(ticketQueryKeys.detail("user-2", "ticket-1")).not.toEqual(
      ticketQueryKeys.detail("user-1", "ticket-1"),
    );
  });
});
