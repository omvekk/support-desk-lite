"use client";

import type { TicketDetail } from "@repo/contracts";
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
import { Button } from "@/components/ui/button";
import { statusClass } from "./ticket-detail-format";

type CopyLinkStatus = "copied" | "failed" | null;

/**
 * Shared Customer/Support detail header. Staff-only affordances are gated by
 * the API-provided viewer role and the deployment write flag.
 */
export function TicketDetailHeader({
  detail,
  locale,
  writesAllowed,
  copyLinkStatus,
  onCopyLink,
  onOpenCloseDialog,
}: {
  detail: TicketDetail;
  locale: string;
  writesAllowed: boolean;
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
    <header className="ticket-detail-head">
      {customerView ? (
        <p className="ticket-back-link">
          <Link href={backHref}>
            <ArrowLeft aria-hidden="true" size={14} />
            {t("backToTickets")}
          </Link>
        </p>
      ) : null}
      <div className="ticket-detail-eyebrow">
        <span className="ticket-mono">{ticket.number}</span>
        <span aria-hidden="true">·</span>
        <span>{categoryLabel}</span>
        {staffData ? (
          <>
            <span aria-hidden="true">·</span>
            <span
              className={`ticket-priority ticket-priority--${staffData.priority}`}
            >
              <span aria-hidden="true" className="ticket-priority__bars">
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
      <h1>{ticket.subject}</h1>
      <div className="ticket-detail-submeta">
        {staffData ? (
          <span className="ticket-customer-summary">
            <span aria-hidden="true" className="ticket-customer-avatar">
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
      <div className="ticket-detail-actions">
        <span className={statusClass(ticket.status)}>
          <CircleDot aria-hidden="true" size={11} />
          {statusLabel}
        </span>
        {staffData && writesAllowed && ticket.status !== "closed" ? (
          <Link
            className="ticket-button ticket-button--ink ticket-button--small"
            href="#ticket-public-reply"
          >
            <MessageSquare aria-hidden="true" size={14} />
            {t("replyToCustomer")}
          </Link>
        ) : null}
        {staffData ? (
          <Button
            aria-live="polite"
            className="ticket-button ticket-button--secondary ticket-button--small"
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
        {customerView && ticket.status === "resolved" && writesAllowed ? (
          <Button
            className="ticket-button ticket-button--ink"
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
