"use client";

import type { TicketDetail } from "@repo/contracts";
import { ShieldCheck, Tag } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  ticketCardClass,
  ticketCardHeadClass,
  ticketSoftTagClass,
} from "../ticket-card-classes";

const propertiesBaseClass =
  "ticket-properties m-0 grid gap-3 px-4 py-[15px] [&_dd]:m-0 [&_dd]:min-w-0 [&_dd]:text-secondary-foreground [&_dd]:[overflow-wrap:anywhere] [&_dt]:text-muted-foreground [&>div]:grid";

/**
 * Footer strip for the properties card. Inlined here because this panel is its
 * only consumer.
 */
const ticketCardFootClass =
  "ticket-card__foot flex items-start gap-[5px] border-t border-line-soft px-4 py-[10px] text-[12px] leading-[1.5] text-muted-foreground [&>svg]:mt-0.5 [&>svg]:flex-none";

/**
 * Support rows are label/value pairs on one line (88px label column).
 * Portal rows stack and, below 1024px, sit two-per-row.
 */
const supportPropertiesClass = `${propertiesBaseClass} [&>div]:grid-cols-[88px_minmax(0,1fr)] [&>div]:items-center [&>div]:gap-2.5 [&_dd]:text-[13.5px] [&_dt]:text-[12.5px]`;

const portalPropertiesClass = `${propertiesBaseClass} [&>div]:gap-[3px] [&_dd]:text-[12.5px] [&_dt]:text-[11.5px] [@media(min-width:621px)_and_(max-width:1024px)]:grid-cols-2 [@media(max-width:620px)]:grid-cols-1`;

const supportSideClass =
  "ticket-detail-side grid gap-3.5 [@media(min-width:821px)_and_(max-width:1120px)]:grid-cols-2 [@media(min-width:821px)_and_(max-width:1120px)]:items-start [@media(max-width:820px)]:grid-cols-1";

const portalSideClass =
  "ticket-detail-side ticket-detail-side--portal sticky top-[76px] grid gap-3.5 [@media(max-width:1024px)]:static";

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
      className={customerView ? portalSideClass : supportSideClass}
    >
      <section className={ticketCardClass}>
        <header className={ticketCardHeadClass}>
          <Tag aria-hidden="true" size={15} />
          <h2>{t("ticketInformation")}</h2>
          {customerView ? null : (
            <>
              <span className="ticket-card__spacer flex-1" />
              <span className={ticketSoftTagClass}>
                {status === "closed"
                  ? t("closedReadOnly")
                  : writesAllowed
                    ? t("changesSaveAutomatically")
                    : t("ticketReadOnly")}
              </span>
            </>
          )}
        </header>
        <dl
          className={
            customerView ? portalPropertiesClass : supportPropertiesClass
          }
        >
          {properties}
        </dl>
        {!customerView && status !== "closed" ? (
          <footer className={ticketCardFootClass}>
            <ShieldCheck aria-hidden="true" size={12} />
            {t("fields.note")}
          </footer>
        ) : null}
      </section>
      {analysis}
    </aside>
  );
}
