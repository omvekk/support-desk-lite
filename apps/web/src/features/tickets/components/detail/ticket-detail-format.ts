"use client";

import type { TicketDetail, TicketStatus } from "@repo/contracts";
import type { useTranslations } from "next-intl";

type TicketsTranslator = ReturnType<typeof useTranslations<"tickets">>;
type TimelineEvent = TicketDetail["events"][number];

export function statusClass(status: TicketStatus): string {
  switch (status) {
    case "open":
      return "ticket-status ticket-status--open";
    case "in_progress":
      return "ticket-status ticket-status--progress";
    case "waiting_customer":
      return "ticket-status ticket-status--waiting";
    case "resolved":
      return "ticket-status ticket-status--resolved";
    case "closed":
      return "ticket-status ticket-status--closed";
  }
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
  return t("events.assignedWithoutName");
}
