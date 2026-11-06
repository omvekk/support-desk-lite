import type { TicketDetail } from "@repo/contracts";
import { describe, expect, it } from "vitest";
import {
  ticketDetailAccess,
  ticketStatusChoices,
} from "./ticket-detail-permissions";

type StaffDetail = Extract<TicketDetail, { viewerRole: "agent" | "admin" }>;
type CustomerDetail = Extract<TicketDetail, { viewerRole: "customer" }>;

const staffTicket: StaffDetail["ticket"] = {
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
};

const staffDetail: StaffDetail = {
  viewerRole: "agent",
  ticket: staffTicket,
  analysis: null,
  events: [],
};

const customerDetail: CustomerDetail = {
  viewerRole: "customer",
  ticket: {
    id: staffTicket.id,
    number: staffTicket.number,
    subject: staffTicket.subject,
    status: staffTicket.status,
    category: staffTicket.category,
    createdAt: staffTicket.createdAt,
    updatedAt: staffTicket.updatedAt,
    assigneeName: staffTicket.assigneeName,
  },
  events: [],
};

describe("ticket detail access", () => {
  it("lets the assigned Agent act while writes are allowed and the ticket is open", () => {
    const access = ticketDetailAccess(staffDetail, "agent-1", true);

    expect(access.canChangeStatus).toBe(true);
    expect(access.canUpdateFields).toBe(true);
    expect(access.canResubmitAnalysis).toBe(true);
    expect(access.canAssign).toBe(false);
  });

  it("keeps an Agent read-only on someone else's ticket", () => {
    const access = ticketDetailAccess(staffDetail, "agent-2", true);

    expect(access.customerView).toBe(false);
    expect(access.canChangeStatus).toBe(false);
    expect(access.canUpdateFields).toBe(false);
    expect(access.canResubmitAnalysis).toBe(false);
    expect(access.canAssign).toBe(false);
  });

  it("lets an Admin act on and assign any open ticket", () => {
    const access = ticketDetailAccess(
      { ...staffDetail, viewerRole: "admin" },
      "admin-1",
      true,
    );

    expect(access.canChangeStatus).toBe(true);
    expect(access.canUpdateFields).toBe(true);
    expect(access.canAssign).toBe(true);
  });

  it("removes every write affordance in read-only mode or when closed", () => {
    const readOnly = ticketDetailAccess(
      { ...staffDetail, viewerRole: "admin" },
      "admin-1",
      false,
    );
    const closed = ticketDetailAccess(
      {
        ...staffDetail,
        viewerRole: "admin",
        ticket: { ...staffTicket, status: "closed" },
      },
      "admin-1",
      true,
    );

    for (const access of [readOnly, closed]) {
      expect(access.canChangeStatus).toBe(false);
      expect(access.canUpdateFields).toBe(false);
      expect(access.canResubmitAnalysis).toBe(false);
      expect(access.canAssign).toBe(false);
    }
  });

  it("always treats a Customer detail as read-only presentation", () => {
    const access = ticketDetailAccess(customerDetail, "customer-1", true);

    expect(access.customerView).toBe(true);
    expect(access.staffData).toBeNull();
    expect(access.canChangeStatus).toBe(false);
    expect(access.canUpdateFields).toBe(false);
    expect(access.canAssign).toBe(false);
  });
});

describe("ticket status choices", () => {
  it("matches the delivered per-status option lists", () => {
    expect(ticketStatusChoices("open")).toEqual([
      "open",
      "in_progress",
      "waiting_customer",
      "resolved",
    ]);
    expect(ticketStatusChoices("in_progress")).toEqual([
      "in_progress",
      "waiting_customer",
      "resolved",
    ]);
    expect(ticketStatusChoices("waiting_customer")).toEqual([
      "waiting_customer",
      "in_progress",
      "resolved",
    ]);
    expect(ticketStatusChoices("resolved")).toEqual([
      "resolved",
      "in_progress",
    ]);
    expect(ticketStatusChoices("closed")).toEqual(["closed"]);
  });
});
