"use client";

import { useTranslations } from "next-intl";

export function TicketDetailLoading() {
  const t = useTranslations("tickets");

  return (
    <main
      aria-live="polite"
      className="ticket-detail-loading grid min-h-[60vh] place-items-center text-[13px] text-muted-foreground"
      role="status"
    >
      {t("loading")}
    </main>
  );
}
