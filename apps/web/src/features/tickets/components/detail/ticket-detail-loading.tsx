"use client";

import { useTranslations } from "next-intl";

export function TicketDetailLoading() {
  const t = useTranslations("tickets");

  return (
    <main aria-live="polite" className="ticket-detail-loading" role="status">
      {t("loading")}
    </main>
  );
}
