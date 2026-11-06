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
    <div className="ticket-list-footer">
      {t("list.rangeSummary", {
        first: formattedCount(firstItem, locale),
        last: formattedCount(lastItem, locale),
        total: formattedCount(totalItems, locale),
      })}
      <span className="ticket-list-footer__spacer" />
      <span>{t("list.sortedByActivity")}</span>
    </div>
  );
}
