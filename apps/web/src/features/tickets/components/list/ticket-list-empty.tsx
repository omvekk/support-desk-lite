"use client";

import { Inbox } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

export function TicketListEmpty({
  filtered,
  canCreate,
  customer,
}: {
  filtered: boolean;
  canCreate: boolean;
  customer: boolean;
}) {
  const t = useTranslations("tickets");
  return (
    <section className="ticket-list-empty" aria-live="polite">
      <span aria-hidden="true" className="ticket-list-empty__icon">
        <Inbox size={19} />
      </span>
      <h2>{filtered ? t("list.noMatches") : t("list.emptyHeading")}</h2>
      <p>
        {filtered ? t("list.noMatchesDescription") : t("list.emptyDescription")}
      </p>
      {!filtered && canCreate && customer ? (
        <Link
          className="ticket-list-secondary-button"
          href="/portal/tickets/new"
        >
          {t("createTicket")}
        </Link>
      ) : null}
    </section>
  );
}
