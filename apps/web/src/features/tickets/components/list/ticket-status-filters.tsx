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

/**
 * A 31px minimum height inside a 32px shadcn button, 7px radius, surface
 * background, muted label, ink hover, and the pressed ink fill of the deleted
 * `ticket-list.css`. `text-[12.5px]!` is required because the unlayered
 * `button { font: inherit }` reset outranks font utilities on buttons.
 */
const filterButtonClass =
  "ticket-list-filter cursor-pointer bg-clip-border gap-[7px] rounded-[7px] border-border bg-card px-2.5 text-[12.5px]! text-muted-foreground hover:border-input hover:bg-card hover:text-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-white aria-pressed:hover:border-foreground aria-pressed:hover:bg-foreground aria-pressed:hover:text-white";

const filterCountClass = "font-mono text-[10.5px] opacity-[0.72]";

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
      <legend className="sr-only">{t("list.filterLabel")}</legend>
      <Button
        variant="outline"
        aria-pressed={selectedStatus === null}
        className={filterButtonClass}
        onClick={() => onSelect(null)}
        type="button"
      >
        {t("list.allStatuses")}
        {counts ? (
          <span className={filterCountClass}>
            {formattedCount(counts.all, locale)}
          </span>
        ) : null}
      </Button>
      {statuses.map((status) => (
        <Button
          variant="outline"
          aria-pressed={selectedStatus === status}
          className={filterButtonClass}
          key={status}
          onClick={() => onSelect(status)}
          type="button"
        >
          {t(`status.${status}`)}
          {counts ? (
            <span className={filterCountClass}>
              {formattedCount(counts.byStatus[status], locale)}
            </span>
          ) : null}
        </Button>
      ))}
    </fieldset>
  );
}
