import type { TicketDetail, TicketStatus } from "@repo/contracts";

type StaffDetail = Extract<TicketDetail, { viewerRole: "agent" | "admin" }>;
type StaffTicket = StaffDetail["ticket"];

export type TicketDetailAccess = {
  customerView: boolean;
  staffData: StaffTicket | null;
  staffAnalysis: StaffDetail["analysis"] | null;
  canChangeStatus: boolean;
  canResubmitAnalysis: boolean;
  canUpdateFields: boolean;
  canAssign: boolean;
};

/**
 * UI affordances only. The API remains authoritative for every operation.
 */
export function ticketDetailAccess(
  detail: TicketDetail | undefined,
  userId: string,
): TicketDetailAccess {
  if (!detail || detail.viewerRole === "customer") {
    return {
      customerView: true,
      staffData: null,
      staffAnalysis: null,
      canChangeStatus: false,
      canResubmitAnalysis: false,
      canUpdateFields: false,
      canAssign: false,
    };
  }

  const staffData = detail.ticket;
  const assignedToCurrentUser =
    detail.viewerRole === "admin" || staffData.assigneeId === userId;
  const actionable = staffData.status !== "closed" && assignedToCurrentUser;

  return {
    customerView: false,
    staffData,
    staffAnalysis: detail.analysis,
    canChangeStatus: actionable,
    canResubmitAnalysis: actionable,
    canUpdateFields: actionable,
    canAssign: detail.viewerRole === "admin" && actionable,
  };
}

export function ticketStatusChoices(status: TicketStatus): TicketStatus[] {
  if (status === "open") {
    return ["open", "in_progress", "waiting_customer", "resolved"];
  }
  if (status === "in_progress") {
    return ["in_progress", "waiting_customer", "resolved"];
  }
  if (status === "waiting_customer") {
    return ["waiting_customer", "in_progress", "resolved"];
  }
  if (status === "resolved") {
    return ["resolved", "in_progress"];
  }
  return ["closed"];
}

export function canReadAssignableAgents(
  detail: TicketDetail | undefined,
): boolean {
  return Boolean(
    detail?.viewerRole === "admin" && detail.ticket.status !== "closed",
  );
}
