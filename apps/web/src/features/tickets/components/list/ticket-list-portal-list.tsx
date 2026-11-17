"use client";

import type { TicketList } from "@repo/contracts";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ActivityTime, TicketStatusBadge } from "./ticket-list-primitives";

const portalCardClass =
  "ticket-list-portal-card overflow-hidden rounded-[14px] border border-border bg-card shadow-[0_1px_3px_rgba(19,24,27,0.05)] [&>a+a]:border-t [&>a+a]:border-line-soft aria-busy:pointer-events-none aria-busy:opacity-[0.72]";

const portalRowClass =
  "ticket-list-portal-row group grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-5 py-4 no-underline transition-[background] duration-[140ms] ease-[var(--ease)] hover:bg-surface-raised [@media(max-width:620px)]:grid-cols-1 [@media(max-width:620px)]:px-[15px] [@media(max-width:620px)]:py-3.5";

const numberClass =
  "ticket-list-number shrink-0 font-mono text-xs whitespace-nowrap text-muted-foreground no-underline hover:text-accent-foreground hover:underline hover:underline-offset-[3px]";

const portalSubjectClass =
  "ticket-list-subject min-w-0 text-[15px] font-medium leading-[1.45] text-foreground no-underline [overflow-wrap:anywhere] hover:text-accent-foreground hover:underline hover:underline-offset-[3px]";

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
      className={portalCardClass}
    >
      {data.viewerRole === "customer"
        ? data.items.map((item) => (
            <Link
              className={portalRowClass}
              href={`/portal/tickets/${item.id}`}
              key={item.id}
            >
              <div className="ticket-list-portal-row__main min-w-0">
                <div className="ticket-list-portal-row__title flex min-w-0 items-baseline gap-[9px]">
                  <span className={numberClass}>{item.number}</span>
                  <span className={portalSubjectClass}>{item.subject}</span>
                </div>
                <div className="ticket-list-portal-row__meta mt-[5px] flex flex-wrap gap-x-[9px] gap-y-1 text-[12.5px] text-muted-foreground">
                  {item.status === "waiting_customer" ? (
                    <span className="ticket-list-needs-reply inline-flex min-h-[19px] items-center rounded-full border border-warning-line bg-warning-soft px-[7px] text-[10px] font-semibold whitespace-nowrap text-warning">
                      {t("list.needsReply")}
                    </span>
                  ) : (
                    <span>{t(`list.customerActivity.${item.status}`)}</span>
                  )}
                  <span
                    aria-hidden="true"
                    className="ticket-list-separator text-separator-muted"
                  >
                    ·
                  </span>
                  <span>
                    {t("list.assigneeMeta", {
                      name: item.assigneeName ?? t("unassigned"),
                    })}
                  </span>
                </div>
              </div>
              <div className="ticket-list-portal-row__right flex items-center justify-self-end gap-3 [@media(max-width:620px)]:mt-0.5 [@media(max-width:620px)]:justify-self-start">
                <TicketStatusBadge status={item.status} />
                <span className="ticket-list-activity text-xs whitespace-nowrap text-muted-foreground [@media(max-width:620px)]:hidden">
                  <ActivityTime date={item.updatedAt} format="shortDate" />
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="ticket-list-chevron shrink-0 text-ink-faint group-hover:text-secondary-foreground [@media(max-width:620px)]:hidden"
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
