"use client";

import type { TicketDetail } from "@repo/contracts";
import { useTranslations } from "next-intl";
import { LocalDate } from "@/components/local-date";

type Ticket = TicketDetail["ticket"];

/** Ticket number property row (position differs by audience). */
export function TicketNumberRow({ number }: { number: string }) {
  const t = useTranslations("tickets");

  return (
    <div>
      <dt>{t("ticketNumber")}</dt>
      <dd className="ticket-mono">{number}</dd>
    </div>
  );
}

/** Staff-only customer row. */
export function TicketCustomerRow({ customerName }: { customerName: string }) {
  const t = useTranslations("tickets");

  return (
    <div>
      <dt>{t("customerLabel")}</dt>
      <dd>
        <span className="ticket-customer-summary">
          <span aria-hidden="true" className="ticket-customer-avatar">
            {[...customerName][0] ?? "?"}
          </span>
          <span>{customerName}</span>
        </span>
      </dd>
    </div>
  );
}

/** Created/updated rows. Customer sees absolute dates; staff sees relative. */
export function TicketTimestamps({
  ticket,
  customerView,
  locale,
}: {
  ticket: Ticket;
  customerView: boolean;
  locale: string;
}) {
  const t = useTranslations("tickets");

  return (
    <>
      <div>
        <dt>{t("createdAtLabel")}</dt>
        <dd>
          <LocalDate date={ticket.createdAt} locale={locale} />
        </dd>
      </div>
      <div>
        <dt>{t("updatedAtLabel")}</dt>
        <dd>
          <LocalDate
            date={ticket.updatedAt}
            format={customerView ? "shortDateTime" : "relative"}
            locale={locale}
          />
        </dd>
      </div>
    </>
  );
}
