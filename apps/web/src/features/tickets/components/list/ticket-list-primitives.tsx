"use client";

import type { TicketPriority, TicketStatus } from "@repo/contracts";
import { useLocale, useTranslations } from "next-intl";
import { LocalDate } from "@/components/local-date";
import { Badge } from "@/components/ui/badge";

/**
 * Explicit status/priority/person maps replace the previous runtime class
 * concatenation (`ticket-list-status--${status}`), so every Tailwind utility is
 * statically visible to the compiler.
 */
const statusClass: Record<TicketStatus, string> = {
  open: "border-status-open-line bg-status-open-soft text-info",
  in_progress: "border-accent-line bg-accent-soft text-primary",
  waiting_customer: "border-warning-line bg-warning-soft text-warning",
  resolved: "border-status-resolved-line bg-status-resolved-soft text-success",
  closed: "border-status-closed-line bg-status-closed-soft text-closed",
};

const statusBadgeClass =
  "ticket-list-status min-h-6 gap-1.5 rounded-full px-2 text-xs font-semibold";

const avatarClass: Record<"customer" | "agent", string> = {
  customer: "bg-avatar-customer text-avatar-customer-ink",
  agent: "bg-avatar-agent text-avatar-agent-ink",
};

const priorityClass: Record<TicketPriority, string> = {
  high: "text-danger",
  medium: "text-warning",
  low: "text-priority-low",
};

const priorityBarsClass: Record<TicketPriority, string> = {
  high: "",
  medium: "[&>i:nth-child(3)]:opacity-25",
  low: "[&>i:nth-child(n+2)]:opacity-25",
};

const priorityBarsSharedClass =
  "flex h-2.5 items-end gap-[1.5px] [&>i]:w-[3px] [&>i]:rounded-[1px] [&>i]:bg-current [&>i:nth-child(1)]:h-1 [&>i:nth-child(2)]:h-[7px] [&>i:nth-child(3)]:h-2.5";

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const t = useTranslations("tickets");
  return (
    <Badge className={`${statusBadgeClass} ${statusClass[status]}`}>
      <span
        aria-hidden="true"
        className="size-1.5 shrink-0 rounded-full bg-current"
      />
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
      <span className="ticket-list-person flex min-w-0 items-center gap-[7px] [overflow-wrap:anywhere]">
        <span className="ticket-list-person__empty text-muted-foreground">
          {t("unassigned")}
        </span>
      </span>
    );
  }

  return (
    <span className="ticket-list-person flex min-w-0 items-center gap-[7px] [&>span:last-child]:min-w-0 [overflow-wrap:anywhere]">
      <span
        aria-hidden="true"
        className={`ticket-list-avatar grid size-[23px] shrink-0 place-items-center rounded-full text-[9.5px] font-semibold ${avatarClass[kind]}`}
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
    <span
      className={`ticket-list-priority inline-flex items-center gap-[5px] text-[12.5px] whitespace-nowrap ${priorityClass[priority]}`}
    >
      <span
        aria-hidden="true"
        className={`ticket-list-priority__bars ${priorityBarsSharedClass} ${priorityBarsClass[priority]}`}
      >
        <i />
        <i />
        <i />
      </span>
      {t(`priority.${priority}`)}
    </span>
  );
}
