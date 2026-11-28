"use client";

import type { TicketDetail, TicketPriority } from "@repo/contracts";
import {
  ArrowLeft,
  CheckCircle2,
  CircleDot,
  Copy,
  MessageSquare,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { LocalDate } from "@/components/local-date";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ticketButtonInkClass,
  ticketButtonSecondarySmallClass,
} from "../ticket-button-classes";
import { statusClass } from "./ticket-detail-format";

type CopyLinkStatus = "copied" | "failed" | null;

const backLinkClass =
  "ticket-back-link mb-1.5 [&_a]:inline-flex [&_a]:items-center [&_a]:gap-1 [&_a]:text-[12.5px] [&_a]:text-muted-foreground [&_a]:no-underline hover:[&_a]:text-foreground";

/**
 * 30px ink action used only by the "reply to customer" jump link. Inlined here
 * because this is its single consumer; the shared small-button shape and ink
 * tone stay in `ticket-button-classes.ts` for the other variants.
 */
const inkSmallActionClass =
  "ticket-button inline-flex h-[30px] min-h-[30px] items-center justify-center gap-1.5 rounded-[7px] border bg-clip-border px-[9px] text-[13px]! font-semibold! leading-none! whitespace-nowrap no-underline transition-[background-color,border-color,color] duration-[140ms] ease-[var(--ease)] outline-none select-none disabled:pointer-events-none disabled:cursor-not-allowed motion-reduce:transition-none [&_svg]:size-3.5! border-foreground bg-foreground text-white hover:border-secondary-foreground hover:bg-secondary-foreground";

const priorityTone: Record<TicketPriority, string> = {
  high: "text-danger",
  medium: "text-warning",
  low: "text-priority-low",
};

const priorityBarsTone: Record<TicketPriority, string> = {
  high: "",
  medium: "[&>i:nth-child(3)]:opacity-25",
  low: "[&>i:nth-child(n+2)]:opacity-25",
};

const priorityBarsClass =
  "ticket-priority__bars inline-flex h-2.5 flex-none items-end gap-[1.5px] [&>i]:w-[3px] [&>i]:rounded-[1px] [&>i]:bg-current [&>i:nth-child(1)]:h-1 [&>i:nth-child(2)]:h-[7px] [&>i:nth-child(3)]:h-2.5";

const customerSummaryClass =
  "ticket-customer-summary inline-flex items-center gap-1.5 text-secondary-foreground";

const customerAvatarClass =
  "ticket-customer-avatar inline-flex size-5 flex-none items-center justify-center rounded-full bg-avatar-summary text-[9.5px] font-semibold text-avatar-summary-ink";

/**
 * Shared Customer/Support detail header. Staff-only affordances follow the
 * API-provided viewer role and current ticket state.
 */
export function TicketDetailHeader({
  detail,
  locale,
  copyLinkStatus,
  onCopyLink,
  onOpenCloseDialog,
}: {
  detail: TicketDetail;
  locale: string;
  copyLinkStatus: CopyLinkStatus;
  onCopyLink: () => void;
  onOpenCloseDialog: () => void;
}) {
  const t = useTranslations("tickets");
  const ticket = detail.ticket;
  const customerView = detail.viewerRole === "customer";
  const staffData = customerView ? null : detail.ticket;
  const categoryLabel = t(`category.${ticket.category}`);
  const statusLabel = t(`status.${ticket.status}`);
  const backHref = customerView ? "/portal/tickets" : "/desk/tickets";

  return (
    <header className="ticket-detail-head px-0.5 pt-0.5 pb-[17px]">
      {customerView ? (
        <p className={backLinkClass}>
          <Link href={backHref}>
            <ArrowLeft aria-hidden="true" size={14} />
            {t("backToTickets")}
          </Link>
        </p>
      ) : null}
      <div className="ticket-detail-eyebrow flex flex-wrap items-center gap-[7px] text-[12px] text-muted-foreground [&_.ticket-mono]:font-[550]">
        <span className="ticket-mono font-mono text-[12px] tabular-nums text-secondary-foreground">
          {ticket.number}
        </span>
        <span aria-hidden="true">·</span>
        <span>{categoryLabel}</span>
        {staffData ? (
          <>
            <span aria-hidden="true">·</span>
            <span
              className={`ticket-priority inline-flex items-center gap-[5px] ${priorityTone[staffData.priority]}`}
            >
              <span
                aria-hidden="true"
                className={`${priorityBarsClass} ${priorityBarsTone[staffData.priority]}`}
              >
                <i />
                <i />
                <i />
              </span>
              {t("prioritySummary", {
                priority: t(`priority.${staffData.priority}`),
              })}
            </span>
          </>
        ) : null}
      </div>
      <h1 className="mt-[7px] text-[clamp(22px,2.2vw,27px)] font-semibold leading-[1.3] tracking-[-0.02em] text-foreground [overflow-wrap:anywhere]">
        {ticket.subject}
      </h1>
      <div className="ticket-detail-submeta mt-2 flex flex-wrap gap-[5px_12px] text-[12px] text-muted-foreground">
        {staffData ? (
          <span className={customerSummaryClass}>
            <span aria-hidden="true" className={customerAvatarClass}>
              {[...staffData.customerName][0] ?? "?"}
            </span>
            {staffData.customerName} · {t("roles.customer")}
          </span>
        ) : null}
        <span>
          {t("createdAt")} <LocalDate date={ticket.createdAt} locale={locale} />
        </span>
        {staffData ? (
          <span>
            {t("updatedAtLabel")}{" "}
            <LocalDate
              date={ticket.updatedAt}
              format="relative"
              locale={locale}
            />
          </span>
        ) : null}
      </div>
      <div className="ticket-detail-actions mt-4 flex flex-wrap items-center gap-2">
        <Badge
          className={`h-auto py-0 [&>svg]:size-[11px]! ${statusClass(ticket.status)}`}
        >
          <CircleDot aria-hidden="true" size={11} />
          {statusLabel}
        </Badge>
        {staffData && ticket.status !== "closed" ? (
          <Link className={inkSmallActionClass} href="#ticket-public-reply">
            <MessageSquare aria-hidden="true" size={14} />
            {t("replyToCustomer")}
          </Link>
        ) : null}
        {staffData ? (
          <Button
            aria-live="polite"
            className={ticketButtonSecondarySmallClass}
            onClick={onCopyLink}
            type="button"
          >
            <Copy aria-hidden="true" size={13} />
            {copyLinkStatus === "copied"
              ? t("ticketLinkCopied")
              : copyLinkStatus === "failed"
                ? t("ticketLinkCopyFailed")
                : t("copyTicketLink")}
          </Button>
        ) : null}
        {customerView && ticket.status === "resolved" ? (
          <Button
            className={ticketButtonInkClass}
            onClick={onOpenCloseDialog}
            type="button"
          >
            <CheckCircle2 aria-hidden="true" size={14} />
            {t("confirmResolved")}
          </Button>
        ) : null}
      </div>
    </header>
  );
}
