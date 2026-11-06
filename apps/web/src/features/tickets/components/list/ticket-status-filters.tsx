"use client";

import type { TicketStatus } from "@repo/contracts";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { formattedCount } from "./ticket-list-format";

const statuses = [
  "open",
  "in_progress",
  "waiting_customer",
  "resolved",
  "closed",
] as const satisfies readonly TicketStatus[];

export function TicketStatusFilters({
  counts,
  selectedStatus,
  onSelect,
}: {
  counts?: {
    all: number;
    byStatus: Record<TicketStatus, number>;
  };
  selectedStatus: TicketStatus | null;
  onSelect: (status: TicketStatus | null) => void;
}) {
  const t = useTranslations("tickets");
  const locale = useLocale();
  return (
    <fieldset
      aria-label={t("list.filterLabel")}
      className="ticket-list-status-filters mb-[14px] flex min-w-0 flex-wrap gap-1.5 border-0 p-0"
    >
      <legend className="ticket-list-sr-only">{t("list.filterLabel")}</legend>
      <Button
        variant="outline"
        aria-pressed={selectedStatus === null}
        className="ticket-list-filter"
        onClick={() => onSelect(null)}
        type="button"
      >
        {t("list.allStatuses")}
        {counts ? <span>{formattedCount(counts.all, locale)}</span> : null}
      </Button>
      {statuses.map((status) => (
        <Button
          variant="outline"
          aria-pressed={selectedStatus === status}
          className="ticket-list-filter"
          key={status}
          onClick={() => onSelect(status)}
          type="button"
        >
          {t(`status.${status}`)}
          {counts ? (
            <span>{formattedCount(counts.byStatus[status], locale)}</span>
          ) : null}
        </Button>
      ))}
    </fieldset>
  );
}
