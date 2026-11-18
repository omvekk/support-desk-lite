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
    <section
      className="ticket-list-empty grid min-h-[190px] content-center justify-items-center gap-[9px] rounded-[14px] border border-border bg-card p-[35px_24px] text-center text-muted-foreground"
      aria-live="polite"
    >
      <span
        aria-hidden="true"
        className="ticket-list-empty__icon grid size-10 place-items-center rounded-[10px] bg-secondary text-muted-foreground"
      >
        <Inbox size={19} />
      </span>
      <h2 className="text-[15px] font-semibold text-foreground">
        {filtered ? t("list.noMatches") : t("list.emptyHeading")}
      </h2>
      <p className="max-w-[360px] text-[13px] leading-[1.6]">
        {filtered ? t("list.noMatchesDescription") : t("list.emptyDescription")}
      </p>
      {!filtered && canCreate && customer ? (
        <Link
          className="ticket-list-secondary-button mt-0.5 inline-flex min-h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[6px] border border-border bg-card px-2.5 text-[12px] text-secondary-foreground no-underline hover:bg-secondary"
          href="/portal/tickets/new"
        >
          {t("createTicket")}
        </Link>
      ) : null}
    </section>
  );
}
