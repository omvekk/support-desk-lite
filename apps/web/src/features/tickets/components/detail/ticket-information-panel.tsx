"use client";

import type { TicketDetail } from "@repo/contracts";
import { ShieldCheck, Tag } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

/**
 * Sidebar shell: property rows plus the AI analysis slot. Staff header badge
 * and footer note follow ticket lifecycle/write state.
 */
export function TicketInformationPanel({
  customerView,
  status,
  writesAllowed,
  properties,
  analysis,
}: {
  customerView: boolean;
  status: TicketDetail["ticket"]["status"];
  writesAllowed: boolean;
  properties: ReactNode;
  analysis?: ReactNode;
}) {
  const t = useTranslations("tickets");

  return (
    <aside
      aria-label={t("ticketInformation")}
      className={
        customerView
          ? "ticket-detail-side ticket-detail-side--portal"
          : "ticket-detail-side"
      }
    >
      <section className="ticket-card">
        <header className="ticket-card__head">
          <Tag aria-hidden="true" size={15} />
          <h2>{t("ticketInformation")}</h2>
          {customerView ? null : (
            <>
              <span className="ticket-card__spacer" />
              <span className="ticket-soft-tag">
                {status === "closed"
                  ? t("closedReadOnly")
                  : writesAllowed
                    ? t("changesSaveAutomatically")
                    : t("ticketReadOnly")}
              </span>
            </>
          )}
        </header>
        <dl className="ticket-properties">{properties}</dl>
        {!customerView && status !== "closed" ? (
          <footer className="ticket-card__foot">
            <ShieldCheck aria-hidden="true" size={12} />
            {t("fields.note")}
          </footer>
        ) : null}
      </section>
      {analysis}
    </aside>
  );
}
