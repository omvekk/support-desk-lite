"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { formattedCount } from "./ticket-list-format";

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
      className="ticket-list-pagination"
    >
      <Button
        variant="outline"
        aria-label={t("list.previousPage")}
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
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
        type="button"
      >
        <ChevronRight aria-hidden="true" size={15} />
      </Button>
    </nav>
  );
}
