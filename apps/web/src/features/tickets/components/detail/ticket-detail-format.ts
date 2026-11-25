"use client";

import type { TicketDetail, TicketStatus } from "@repo/contracts";
import type { useTranslations } from "next-intl";

type TicketsTranslator = ReturnType<typeof useTranslations<"tickets">>;
type TimelineEvent = TicketDetail["events"][number];

/**
 * Status badge: explicit tone map (no runtime Tailwind concatenation) plus the
 * shared shape that used to live in `.ticket-status` in the deleted
 * `ticket-workflows.css`. The `ticket-status` hook stays on the DOM because the
 * detail journeys assert `.ticket-detail-head .ticket-status`.
 */
const statusTone: Record<TicketStatus, string> = {
  open: "border-status-open-line bg-status-open-soft text-info",
  in_progress: "border-accent-line bg-accent-soft text-accent-foreground",
  waiting_customer: "border-warning-line bg-warning-soft text-warning",
  resolved: "border-status-resolved-line bg-status-resolved-soft text-success",
  closed: "border-status-closed-line bg-status-closed-soft text-closed",
};

export function statusClass(status: TicketStatus): string {
  return `ticket-status inline-flex min-h-[25px] items-center gap-[5px] rounded-full border px-2 text-[11.5px] font-[550] whitespace-nowrap ${statusTone[status]}`;
}

export function eventDescription(
  event: TimelineEvent,
  t: TicketsTranslator,
): string {
  if (event.type === "created") return t("events.created");
  if (event.type === "status_changed") {
    return t("events.statusChanged", {
      from: t(`status.${event.previousValue}`),
      to: t(`status.${event.newValue}`),
    });
  }
  if (event.type === "assigned") {
    if (event.previousAssigneeName && event.assigneeName) {
      return t("events.reassigned", {
        from: event.previousAssigneeName,
        to: event.assigneeName,
      });
    }
    if (event.previousAssigneeName) {
      return t("events.unassigned", { name: event.previousAssigneeName });
    }
    if (event.assigneeName) {
      return t("events.assigned", { name: event.assigneeName });
    }
    return t("events.assignedWithoutName");
  }
  if (event.type === "agent_disabled") {
    return t("events.agentDisabled", {
      actor: event.actorName ?? t("events.adminFallback"),
      formerAssignee:
        event.formerAssigneeName ?? t("events.formerAssigneeFallback"),
    });
  }
  return t("events.assignedWithoutName");
}
