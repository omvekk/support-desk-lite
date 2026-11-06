import type { TicketDetail, TicketMessages } from "@repo/contracts";
import { describe, expect, it } from "vitest";
import { mergeTicketTimeline } from "./ticket-timeline-merge";

type StaffDetail = Extract<TicketDetail, { viewerRole: "agent" | "admin" }>;
type TicketMessage = TicketMessages["messages"][number];

const detail: StaffDetail = {
  viewerRole: "agent",
  ticket: {
    id: "11111111-1111-4111-8111-111111111111",
    number: "SD-1042",
    subject: "Export report timeout",
    status: "open",
    category: "technical",
    priority: "high",
    categoryManuallyConfirmed: false,
    priorityManuallyConfirmed: false,
    customerId: "customer-1",
    customerName: "Lin Zhixia",
    assigneeId: "agent-1",
    assigneeName: "Chen Mu",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  analysis: null,
  events: [
    {
      id: "22222222-2222-4222-8222-222222222222",
      type: "status_changed",
      previousValue: "open",
      newValue: "in_progress",
      createdAt: "2026-01-01T00:02:00.000Z",
    },
    {
      id: "33333333-3333-4333-8333-333333333333",
      type: "created",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "44444444-4444-4444-8444-444444444444",
      type: "assigned",
      previousAssigneeName: null,
      assigneeName: "Chen Mu",
      createdAt: "2026-01-01T00:01:00.000Z",
    },
  ],
};

const messages: TicketMessage[] = [
  {
    id: "55555555-5555-4555-8555-555555555555",
    authorName: "Lin Zhixia",
    authorRole: "customer",
    body: "The report export times out.",
    createdAt: "2026-01-01T00:00:00.000Z",
    visibility: "public",
  },
  {
    id: "66666666-6666-4666-8666-666666666666",
    authorName: "Chen Mu",
    authorRole: "agent",
    body: "Looking into it.",
    createdAt: "2026-01-01T00:01:00.000Z",
    visibility: "internal",
  },
];

describe("ticket timeline merge", () => {
  it("merges messages and events chronologically", () => {
    const timeline = mergeTicketTimeline(detail, messages);

    expect(timeline.map((item) => item.kind)).toEqual([
      "message",
      "event",
      "message",
      "event",
      "event",
    ]);
    expect(timeline.map((item) => item.id)).toEqual([
      "55555555-5555-4555-8555-555555555555",
      "33333333-3333-4333-8333-333333333333",
      "66666666-6666-4666-8666-666666666666",
      "44444444-4444-4444-8444-444444444444",
      "22222222-2222-4222-8222-222222222222",
    ]);
  });

  it("keeps messages before events when they share a timestamp", () => {
    const timeline = mergeTicketTimeline(
      {
        ...detail,
        events: [
          {
            id: "77777777-7777-4777-8777-777777777777",
            type: "created",
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      },
      [
        {
          ...messages[0],
          id: "88888888-8888-4888-8888-888888888888",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    );

    expect(timeline.map((item) => item.kind)).toEqual(["message", "event"]);
  });

  it("sorts same-kind items by id when their timestamps match", () => {
    const timeline = mergeTicketTimeline(
      {
        ...detail,
        events: [
          {
            id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            type: "created",
            createdAt: "2026-01-01T00:00:00.000Z",
          },
          {
            id: "99999999-9999-4999-8999-999999999999",
            type: "created",
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      },
      [],
    );

    expect(timeline.map((item) => item.id)).toEqual([
      "99999999-9999-4999-8999-999999999999",
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    ]);
  });
});
