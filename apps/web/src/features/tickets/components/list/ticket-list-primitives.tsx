"use client";

import type { TicketPriority, TicketStatus } from "@repo/contracts";
import { useLocale, useTranslations } from "next-intl";
import { LocalDate } from "@/components/local-date";
import { Badge } from "@/components/ui/badge";

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const t = useTranslations("tickets");
  return (
    <Badge className={`ticket-list-status ticket-list-status--${status}`}>
      <span aria-hidden="true" className="ticket-list-status__dot" />
      {t(`status.${status}`)}
    </Badge>
  );
}

export function ActivityTime({
  date,
  format,
}: {
  date: string;
  format: "shortDate" | "relative";
}) {
  const locale = useLocale();
  return <LocalDate date={date} format={format} locale={locale} />;
}

export function Person({
  name,
  kind,
}: {
  name: string | null;
  kind: "customer" | "agent";
}) {
  const t = useTranslations("tickets");
  if (!name) {
    return (
      <span className="ticket-list-person">
        <span className="ticket-list-person__empty">{t("unassigned")}</span>
      </span>
    );
  }

  return (
    <span className="ticket-list-person">
      <span
        aria-hidden="true"
        className={`ticket-list-avatar ticket-list-avatar--${kind}`}
      >
        {[...name][0] ?? "?"}
      </span>
      <span>{name}</span>
    </span>
  );
}

export function PriorityLabel({ priority }: { priority: TicketPriority }) {
  const t = useTranslations("tickets");
  return (
    <span className={`ticket-list-priority ticket-list-priority--${priority}`}>
      <span aria-hidden="true" className="ticket-list-priority__bars">
        <i />
        <i />
        <i />
      </span>
      {t(`priority.${priority}`)}
    </span>
  );
}
