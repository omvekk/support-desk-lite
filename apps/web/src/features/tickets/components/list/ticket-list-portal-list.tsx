"use client";

import type { TicketList } from "@repo/contracts";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ActivityTime, TicketStatusBadge } from "./ticket-list-primitives";

export function TicketListPortalList({
  data,
  isFetching,
  children,
}: {
  data: TicketList;
  isFetching: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations("tickets");
  return (
    <section
      aria-label={t("list.customerTicketsLabel")}
      aria-busy={isFetching}
      className="ticket-list-portal-card"
    >
      {data.viewerRole === "customer"
        ? data.items.map((item) => (
            <Link
              className="ticket-list-portal-row"
              href={`/portal/tickets/${item.id}`}
              key={item.id}
            >
              <div className="ticket-list-portal-row__main">
                <div className="ticket-list-portal-row__title">
                  <span className="ticket-list-number">{item.number}</span>
                  <span className="ticket-list-subject">{item.subject}</span>
                </div>
                <div className="ticket-list-portal-row__meta">
                  {item.status === "waiting_customer" ? (
                    <span className="ticket-list-needs-reply">
                      {t("list.needsReply")}
                    </span>
                  ) : (
                    <span>{t(`list.customerActivity.${item.status}`)}</span>
                  )}
                  <span aria-hidden="true" className="ticket-list-separator">
                    ·
                  </span>
                  <span>
                    {t("list.assigneeMeta", {
                      name: item.assigneeName ?? t("unassigned"),
                    })}
                  </span>
                </div>
              </div>
              <div className="ticket-list-portal-row__right">
                <TicketStatusBadge status={item.status} />
                <span className="ticket-list-activity">
                  <ActivityTime date={item.updatedAt} format="shortDate" />
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="ticket-list-chevron"
                  size={16}
                />
              </div>
            </Link>
          ))
        : null}
      {children}
    </section>
  );
}
