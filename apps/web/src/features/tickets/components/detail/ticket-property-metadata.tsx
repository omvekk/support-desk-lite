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
      <dd className="ticket-mono font-mono text-[12px] tabular-nums text-secondary-foreground">
        {number}
      </dd>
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
        <span className="ticket-customer-summary inline-flex items-center gap-1.5 text-secondary-foreground">
          <span
            aria-hidden="true"
            className="ticket-customer-avatar inline-flex size-5 flex-none items-center justify-center rounded-full bg-avatar-summary text-[9.5px] font-semibold text-avatar-summary-ink"
          >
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
