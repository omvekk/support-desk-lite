"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { formattedCount } from "./ticket-list-format";

const pageButtonClass =
  "size-[30px] cursor-pointer bg-clip-border rounded-[6px] border-border bg-card p-0 text-secondary-foreground hover:bg-card hover:text-secondary-foreground disabled:cursor-default disabled:text-ink-disabled";

export function TicketListPagination({
  page,
  totalPages,
  onPage,
}: {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
}) {
  const t = useTranslations("tickets");
  const locale = useLocale();
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label={t("list.paginationLabel")}
      className="ticket-list-pagination mt-2.5 flex items-center justify-end gap-[9px] text-[12px] text-muted-foreground"
    >
      <Button
        variant="outline"
        aria-label={t("list.previousPage")}
        className={pageButtonClass}
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        type="button"
      >
        <ChevronLeft aria-hidden="true" size={15} />
      </Button>
      <span>
        {t("list.pageSummary", {
          page: formattedCount(page, locale),
          total: formattedCount(totalPages, locale),
        })}
      </span>
      <Button
        variant="outline"
        aria-label={t("list.nextPage")}
        className={pageButtonClass}
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
        type="button"
      >
        <ChevronRight aria-hidden="true" size={15} />
      </Button>
    </nav>
  );
}
