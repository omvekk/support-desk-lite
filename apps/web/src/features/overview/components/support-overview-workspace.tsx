"use client";

import type {
  SupportOverview,
  TicketPriority,
  TicketStatus,
} from "@repo/contracts";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Inbox, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { supportOverviewQueryOptions } from "@/features/overview/queries";
import "./support-overview.css";

const overviewStatuses = [
  "open",
  "in_progress",
  "waiting_customer",
  "resolved",
] as const satisfies readonly TicketStatus[];

type OverviewTicket =
  | Extract<SupportOverview, { viewerRole: "agent" }>["recentTickets"][number]
  | Extract<
      SupportOverview,
      { viewerRole: "admin" }
    >["unassignedTickets"][number];

function StatusCount({
  status,
  count,
}: {
  status: (typeof overviewStatuses)[number];
  count: number;
}) {
  const t = useTranslations("tickets");
  const locale = useLocale();

  return (
    <div className={`support-overview-count support-overview-count--${status}`}>
      <span aria-hidden="true" className="support-overview-count__dot" />
      <span className="support-overview-count__label">
        {t(`status.${status}`)}
      </span>
      <span className="support-overview-count__value">
        {new Intl.NumberFormat(locale).format(count)}
      </span>
    </div>
  );
}

function StatusBadge({ status }: { status: TicketStatus }) {
  const t = useTranslations("tickets");

  return (
    <span
      className={`support-overview-status support-overview-status--${status}`}
    >
      <span aria-hidden="true" className="support-overview-status__dot" />
      {t(`status.${status}`)}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const t = useTranslations("tickets");

  return (
    <span
      className={`support-overview-priority support-overview-priority--${priority}`}
    >
      <span aria-hidden="true" className="support-overview-priority__bars">
        <i />
        <i />
        <i />
      </span>
      {t(`priority.${priority}`)}
    </span>
  );
}

function ActivityTime({ date }: { date: string }) {
  const locale = useLocale();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const label = mounted
    ? new Intl.DateTimeFormat(locale, {
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        month: "short",
      }).format(new Date(date))
    : date.slice(0, 10);

  return (
    <time dateTime={date} title={new Date(date).toISOString()}>
      {label}
    </time>
  );
}

function TicketRows({
  tickets,
  emptyMessage,
}: {
  tickets: OverviewTicket[];
  emptyMessage: string;
}) {
  const t = useTranslations("overview");

  if (tickets.length === 0) {
    return (
      <div className="support-overview-empty" role="status">
        <Inbox aria-hidden="true" size={18} />
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ul className="support-overview-ticket-list">
      {tickets.map((ticket) => (
        <li key={ticket.id}>
          <Link
            className="support-overview-ticket"
            href={`/desk/tickets/${ticket.id}`}
          >
            <span className="support-overview-ticket__main">
              <span className="support-overview-ticket__title">
                <span className="support-overview-ticket__number">
                  {ticket.number}
                </span>
                <span className="support-overview-ticket__subject">
                  {ticket.subject}
                </span>
              </span>
              <span className="support-overview-ticket__customer">
                {t("customerLabel")}: {ticket.customerName}
              </span>
            </span>
            <span className="support-overview-ticket__meta">
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              <span className="support-overview-ticket__activity">
                <span className="support-overview-sr-only">
                  {t("activityLabel")}:{" "}
                </span>
                <ActivityTime date={ticket.updatedAt} />
              </span>
              <ArrowRight
                aria-hidden="true"
                className="support-overview-ticket__arrow"
                size={15}
              />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function OverviewPanel({
  title,
  tickets,
  emptyMessage,
  count,
}: {
  title: string;
  tickets: OverviewTicket[];
  emptyMessage: string;
  count?: number;
}) {
  const locale = useLocale();

  return (
    <section className="support-overview-panel">
      <header className="support-overview-panel__head">
        <h2>{title}</h2>
        {count !== undefined ? (
          <span className="support-overview-panel__count">
            {new Intl.NumberFormat(locale).format(count)}
          </span>
        ) : null}
      </header>
      <TicketRows emptyMessage={emptyMessage} tickets={tickets} />
    </section>
  );
}

export function SupportOverviewWorkspace() {
  const t = useTranslations("overview");
  const currentUser = useQuery(currentUserQueryOptions());
  const userId = currentUser.data?.id ?? "";
  const overview = useQuery(supportOverviewQueryOptions(userId));
  const data = overview.data;
  const intro =
    currentUser.data?.role === "admin" ? t("adminIntro") : t("agentIntro");

  return (
    <main className="support-overview-main">
      {!currentUser.data?.businessWritesAllowed ? (
        <div className="support-overview-readonly" role="status">
          <strong>{t("readOnlyTitle")}</strong> {t("readOnlyDescription")}
        </div>
      ) : null}
      <header className="support-overview-heading">
        <div>
          <h1>{t("title")}</h1>
          <p>{intro}</p>
        </div>
        <Link className="support-overview-view-all" href="/desk/tickets">
          {t("viewTickets")}
          <ArrowRight aria-hidden="true" size={15} />
        </Link>
      </header>

      {overview.isPending && !overview.isFetched ? (
        <p className="support-overview-message" role="status">
          {t("loading")}
        </p>
      ) : !data && overview.isFetched ? (
        <section className="support-overview-message support-overview-message--error">
          <p role="alert">{t("loadError")}</p>
          <button
            className="support-overview-retry"
            aria-busy={overview.isFetching}
            aria-live="polite"
            disabled={overview.isFetching}
            onClick={() => void overview.refetch()}
            type="button"
          >
            {overview.isFetching ? (
              <LoaderCircle
                aria-hidden="true"
                className="request-spinner"
                size={14}
              />
            ) : null}
            {overview.isFetching ? t("retrying") : t("retry")}
          </button>
        </section>
      ) : data ? (
        <>
          <section
            aria-label={t("statusCounts")}
            className="support-overview-count-grid"
          >
            {overviewStatuses.map((status) => (
              <StatusCount
                count={data.counts[status]}
                key={status}
                status={status}
              />
            ))}
          </section>

          {data.viewerRole === "agent" ? (
            <div className="support-overview-panels">
              <OverviewPanel
                emptyMessage={t("emptyRecent")}
                tickets={data.recentTickets}
                title={t("recentTickets")}
              />
              <OverviewPanel
                emptyMessage={t("emptyHighPriority")}
                tickets={data.highPriorityTickets}
                title={t("highPriorityTickets")}
              />
            </div>
          ) : (
            <OverviewPanel
              count={data.unassignedCount}
              emptyMessage={t("emptyUnassigned")}
              tickets={data.unassignedTickets}
              title={t("unassignedTickets")}
            />
          )}
        </>
      ) : null}
    </main>
  );
}
