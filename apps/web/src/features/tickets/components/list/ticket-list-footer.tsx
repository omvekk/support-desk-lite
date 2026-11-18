"use client";

import { useTranslations } from "next-intl";
import { formattedCount } from "./ticket-list-format";

export function TicketListFooter({
  firstItem,
  lastItem,
  locale,
  totalItems,
}: {
  firstItem: number;
  lastItem: number;
  locale: string;
  totalItems: number;
}) {
  const t = useTranslations("tickets");
  return (
    <div className="ticket-list-footer flex min-h-[43px] items-center gap-2.5 border-t border-line-soft px-[14px] py-[9px] text-[12px] text-muted-foreground [@media(max-width:620px)]:flex-wrap">
      {t("list.rangeSummary", {
        first: formattedCount(firstItem, locale),
        last: formattedCount(lastItem, locale),
        total: formattedCount(totalItems, locale),
      })}
      <span className="ticket-list-footer__spacer flex-1" />
      <span>{t("list.sortedByActivity")}</span>
    </div>
  );
}
