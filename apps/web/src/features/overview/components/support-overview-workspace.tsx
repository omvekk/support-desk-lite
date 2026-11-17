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
import { Button } from "@/components/ui/button";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { supportOverviewQueryOptions } from "@/features/overview/queries";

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

/**
 * Overview has no dedicated prototype; these utilities reproduce the captured
 * production baseline (see audit §7 / baseline §4). Status and priority classes
 * are explicit maps instead of the previous template-string concatenation.
 */
const mainClass =
  "support-overview-main mx-auto w-full max-w-[1480px] min-w-0 px-7 pt-[26px] pb-14 [@media(max-width:820px)]:px-4 [@media(max-width:820px)]:pt-5 [@media(max-width:820px)]:pb-[44px]";

const readonlyClass =
  "support-overview-readonly mb-5 rounded-[8px] border border-warning-line bg-warning-soft px-3 py-[10px] text-[12.5px] leading-[1.55] text-amber-deep";

const headingClass =
  "support-overview-heading mb-[18px] flex flex-wrap items-end justify-between gap-3.5 [@media(max-width:620px)]:items-start";

const pageTitleClass =
  "text-[clamp(22px,2vw,27px)] font-semibold leading-[1.25] tracking-[-0.018em] text-foreground";

const introClass = "mt-[5px] text-[13.5px] text-muted-foreground";

const viewAllClass =
  "support-overview-view-all inline-flex min-h-[34px] items-center justify-center gap-[7px] rounded-[7px] border border-input bg-card px-[11px] text-[12.5px] font-medium text-secondary-foreground no-underline transition-[background,color] duration-[140ms] ease-[var(--ease)] hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(max-width:620px)]:w-full";

const countGridClass =
  "support-overview-count-grid mb-[18px] grid grid-cols-4 gap-3 [@media(max-width:1120px)]:grid-cols-2 [@media(max-width:620px)]:grid-cols-1";

const countCardClass =
  "support-overview-count grid min-h-24 min-w-0 grid-cols-[auto_minmax(0,1fr)] content-center items-center gap-x-[9px] gap-y-2 rounded-[14px] border border-border bg-card p-[15px_16px] shadow-3";

const countStatusClass: Record<(typeof overviewStatuses)[number], string> = {
  open: "text-info",
  in_progress: "text-primary",
  waiting_customer: "text-warning",
  resolved: "text-success",
};

const statusToneClass: Record<TicketStatus, string> = {
  open: "border-status-open-line bg-status-open-soft text-info",
  in_progress: "border-accent-line bg-accent-soft text-accent-foreground",
  waiting_customer: "border-warning-line bg-warning-soft text-warning",
  resolved: "border-status-resolved-line bg-status-resolved-soft text-success",
  closed: "border-status-closed-line bg-status-closed-soft text-closed",
};

const priorityToneClass: Record<TicketPriority, string> = {
  high: "text-danger",
  medium: "text-warning",
  low: "text-closed",
};

const priorityBarsToneClass: Record<TicketPriority, string> = {
  high: "",
  medium: "[&>i:nth-child(3)]:opacity-25",
  low: "[&>i:nth-child(n+2)]:opacity-25",
};

const priorityBarsClass =
  "flex h-2.5 items-end gap-[1.5px] [&>i]:w-[3px] [&>i]:rounded-[1px] [&>i]:bg-current [&>i:nth-child(1)]:h-1 [&>i:nth-child(2)]:h-[7px] [&>i:nth-child(3)]:h-2.5";

const panelsClass =
  "support-overview-panels grid min-w-0 grid-cols-2 items-start gap-3.5 [@media(max-width:820px)]:grid-cols-1";

const panelClass =
  "support-overview-panel min-w-0 overflow-hidden rounded-[14px] border border-border bg-card shadow-3";

const panelHeadClass =
  "support-overview-panel__head flex min-h-12 items-center justify-between gap-2.5 border-b border-line-soft px-[15px] py-3";

const ticketListClass =
  "support-overview-ticket-list m-0 list-none p-0 [&>li+li]:border-t [&>li+li]:border-line-soft";

const ticketRowClass =
  "support-overview-ticket group flex min-w-0 items-center justify-between gap-3 px-[15px] py-[13px] text-inherit no-underline transition-[background] duration-[140ms] ease-[var(--ease)] hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(max-width:620px)]:flex-col [@media(max-width:620px)]:items-start";

const ticketMetaClass =
  "support-overview-ticket__meta flex shrink-0 flex-wrap items-center justify-end gap-x-2 gap-y-[5px] [@media(max-width:620px)]:justify-start";

const emptyClass =
  "support-overview-empty grid min-h-[132px] place-content-center justify-items-center gap-2 p-5 text-center text-muted-foreground [&>svg]:text-[var(--muted-2)]";

const emptyCopyClass = "max-w-[48ch] text-[12.5px] leading-[1.55]";

const messageClass =
  "support-overview-message grid min-h-[132px] place-content-center justify-items-center gap-2 p-5 text-center text-muted-foreground";

const errorMessageClass =
  "support-overview-message support-overview-message--error grid min-h-[220px] place-content-center justify-items-center gap-2 rounded-[14px] border border-border bg-card p-5 text-center text-muted-foreground";

const retryClass =
  "support-overview-retry min-h-[34px] cursor-pointer bg-clip-border gap-[7px] rounded-[7px] border-input bg-card px-[11px] text-[12.5px]! font-medium! text-secondary-foreground hover:bg-secondary hover:text-foreground disabled:cursor-wait disabled:opacity-60";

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
    <div
      className={`support-overview-count support-overview-count--${status} ${countCardClass} ${countStatusClass[status]}`}
    >
      <span
        aria-hidden="true"
        className="support-overview-count__dot size-2 shrink-0 rounded-full bg-current"
      />
      <span className="support-overview-count__label min-w-0 text-[12.5px] font-medium leading-[1.35] text-secondary-foreground [overflow-wrap:anywhere]">
        {t(`status.${status}`)}
      </span>
      <span className="support-overview-count__value col-start-2 font-mono text-[24px] font-semibold leading-none tabular-nums text-foreground">
        {new Intl.NumberFormat(locale).format(count)}
      </span>
    </div>
  );
}

function StatusBadge({ status }: { status: TicketStatus }) {
  const t = useTranslations("tickets");

  return (
    <span
      className={`support-overview-status support-overview-status--${status} inline-flex min-h-[22px] items-center gap-[5px] rounded-[5px] border px-[7px] text-[11px] font-[550] whitespace-nowrap ${statusToneClass[status]}`}
    >
      <span
        aria-hidden="true"
        className="support-overview-status__dot size-1.5 shrink-0 rounded-full bg-current"
      />
      {t(`status.${status}`)}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const t = useTranslations("tickets");

  return (
    <span
      className={`support-overview-priority support-overview-priority--${priority} inline-flex items-center gap-[5px] text-[11px] whitespace-nowrap ${priorityToneClass[priority]}`}
    >
      <span
        aria-hidden="true"
        className={`support-overview-priority__bars ${priorityBarsClass} ${priorityBarsToneClass[priority]}`}
      >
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
      <div className={emptyClass} role="status">
        <Inbox aria-hidden="true" size={18} />
        <p className={emptyCopyClass}>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ul className={ticketListClass}>
      {tickets.map((ticket) => (
        <li key={ticket.id}>
          <Link className={ticketRowClass} href={`/desk/tickets/${ticket.id}`}>
            <span className="support-overview-ticket__main grid min-w-0 gap-1">
              <span className="support-overview-ticket__title flex min-w-0 flex-wrap items-baseline gap-x-[9px] gap-y-1">
                <span className="support-overview-ticket__number shrink-0 font-mono text-[11.5px] whitespace-nowrap text-muted-foreground">
                  {ticket.number}
                </span>
                <span className="support-overview-ticket__subject min-w-0 text-[13.5px] font-medium leading-[1.4] text-foreground group-hover:text-accent-foreground [overflow-wrap:anywhere]">
                  {ticket.subject}
                </span>
              </span>
              <span className="support-overview-ticket__customer text-[11.5px] leading-[1.4] text-muted-foreground [overflow-wrap:anywhere]">
                {t("customerLabel")}: {ticket.customerName}
              </span>
            </span>
            <span className={ticketMetaClass}>
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              <span className="support-overview-ticket__activity text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
                <span className="sr-only">{t("activityLabel")}: </span>
                <ActivityTime date={ticket.updatedAt} />
              </span>
              <ArrowRight
                aria-hidden="true"
                className="support-overview-ticket__arrow shrink-0 text-ink-faint group-hover:text-secondary-foreground"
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
    <section className={panelClass}>
      <header className={panelHeadClass}>
        <h2 className="min-w-0 text-sm font-semibold leading-[1.35] text-foreground">
          {title}
        </h2>
        {count !== undefined ? (
          <span className="support-overview-panel__count inline-flex h-[22px] min-w-6 shrink-0 items-center justify-center rounded-[6px] border border-border bg-secondary px-1.5 font-mono text-[11px] tabular-nums text-muted-foreground">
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
    <main className={mainClass}>
      {!currentUser.data?.businessWritesAllowed ? (
        <div className={readonlyClass} role="status">
          <strong>{t("readOnlyTitle")}</strong> {t("readOnlyDescription")}
        </div>
      ) : null}
      <header className={headingClass}>
        <div>
          <h1 className={pageTitleClass}>{t("title")}</h1>
          <p className={introClass}>{intro}</p>
        </div>
        <Link className={viewAllClass} href="/desk/tickets">
          {t("viewTickets")}
          <ArrowRight aria-hidden="true" size={15} />
        </Link>
      </header>

      {overview.isPending && !overview.isFetched ? (
        <p className={messageClass} role="status">
          {t("loading")}
        </p>
      ) : !data && overview.isFetched ? (
        <section className={errorMessageClass}>
          <p className={`${emptyCopyClass} text-danger`} role="alert">
            {t("loadError")}
          </p>
          <Button
            className={retryClass}
            aria-busy={overview.isFetching}
            aria-live="polite"
            disabled={overview.isFetching}
            onClick={() => void overview.refetch()}
            type="button"
            variant="outline"
          >
            {overview.isFetching ? (
              <LoaderCircle
                aria-hidden="true"
                className="request-spinner"
                size={14}
              />
            ) : null}
            {overview.isFetching ? t("retrying") : t("retry")}
          </Button>
        </section>
      ) : data ? (
        <>
          <section aria-label={t("statusCounts")} className={countGridClass}>
            {overviewStatuses.map((status) => (
              <StatusCount
                count={data.counts[status]}
                key={status}
                status={status}
              />
            ))}
          </section>

          {data.viewerRole === "agent" ? (
            <div className={panelsClass}>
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
