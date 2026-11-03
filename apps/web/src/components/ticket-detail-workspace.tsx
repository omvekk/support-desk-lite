"use client";

import type { TicketDetail, TicketStatus } from "@repo/contracts";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  CircleDot,
  Clock3,
  LockKeyhole,
  MessageSquare,
  RefreshCw,
  Tag,
} from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PublicReplyComposer } from "@/components/public-reply-composer";
import { SupportMessageComposer } from "@/components/support-message-composer";
import { currentUserQueryOptions } from "@/lib/current-user-query";
import {
  ticketDetailQueryOptions,
  ticketMessagesQueryOptions,
} from "@/lib/ticket-query";
import "./ticket-workflows.css";

type WorkspaceKind = "customer" | "support";
type TimelineEvent = TicketDetail["events"][number];

function formatDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
}

function statusClass(status: TicketStatus): string {
  switch (status) {
    case "open":
      return "ticket-status ticket-status--open";
    case "in_progress":
      return "ticket-status ticket-status--progress";
    case "waiting_customer":
      return "ticket-status ticket-status--waiting";
    case "resolved":
      return "ticket-status ticket-status--resolved";
    case "closed":
      return "ticket-status ticket-status--closed";
  }
}

function LocalDate({ date, locale }: { date: string; locale: string }) {
  const [formatted, setFormatted] = useState("—");
  useEffect(() => setFormatted(formatDate(date, locale)), [date, locale]);
  return <time dateTime={date}>{formatted}</time>;
}

function eventDescription(
  event: TimelineEvent,
  t: ReturnType<typeof useTranslations<"tickets">>,
): string {
  if (event.type === "created") return t("events.created");
  if (event.type === "status_changed") {
    return t("events.statusChanged", {
      from: t(`status.${event.previousValue}`),
      to: t(`status.${event.newValue}`),
    });
  }
  const assigneeName = "assigneeName" in event ? event.assigneeName : null;
  return assigneeName
    ? t("events.assigned", { name: assigneeName })
    : t("events.assignedWithoutName");
}

export function TicketDetailWorkspace({
  ticketId,
  kind,
}: {
  ticketId: string;
  kind: WorkspaceKind;
}) {
  const t = useTranslations("tickets");
  const locale = useLocale();
  const currentUser = useQuery(currentUserQueryOptions());
  const userId = currentUser.data?.id ?? "";
  const query = useQuery(ticketDetailQueryOptions(userId, ticketId));
  const messagesQuery = useInfiniteQuery(
    ticketMessagesQueryOptions(userId, ticketId),
  );
  const detail = query.data;
  const messages = useMemo(
    () => messagesQuery.data?.pages.flatMap((page) => page.messages) ?? [],
    [messagesQuery.data],
  );
  const timeline = useMemo(() => {
    if (!detail) return [];
    return [
      ...messages.map((message) => ({
        kind: "message" as const,
        createdAt: message.createdAt,
        id: message.id,
        message,
      })),
      ...detail.events.map((event) => ({
        kind: "event" as const,
        createdAt: event.createdAt,
        id: event.id,
        event,
      })),
    ].sort(
      (left, right) =>
        new Date(left.createdAt).getTime() -
          new Date(right.createdAt).getTime() ||
        (left.kind === right.kind
          ? left.id.localeCompare(right.id)
          : left.kind === "message"
            ? -1
            : 1),
    );
  }, [detail, messages]);

  const refresh = useCallback(async () => {
    await Promise.all([query.refetch(), messagesQuery.refetch()]);
  }, [messagesQuery, query]);

  if (currentUser.isError || query.isError) {
    return (
      <main
        className={kind === "customer" ? "portal-main" : "desk-detail-main"}
      >
        <section className="ticket-error-card" role="alert">
          <h1>
            {query.error &&
            "status" in query.error &&
            query.error.status === 404
              ? t("notFound")
              : t("loadError")}
          </h1>
          <Link
            className="ticket-button ticket-button--quiet"
            href={kind === "customer" ? "/portal/tickets" : "/desk/tickets"}
          >
            <ArrowLeft aria-hidden="true" size={14} />
            {t("backToTickets")}
          </Link>
        </section>
      </main>
    );
  }

  if (!detail || currentUser.isPending || query.isPending) {
    return (
      <main aria-live="polite" className="ticket-detail-loading" role="status">
        {t("loading")}
      </main>
    );
  }

  const ticket = detail.ticket;
  const customerView = detail.viewerRole === "customer";
  const statusLabel = t(`status.${ticket.status}`);
  const categoryLabel = t(`category.${ticket.category}`);
  const backHref = customerView ? "/portal/tickets" : "/desk/tickets";
  const staffData = detail.viewerRole === "customer" ? null : detail.ticket;

  const ticketHeader = (
    <header className="ticket-detail-head">
      <p className="ticket-back-link">
        <Link href={backHref}>
          <ArrowLeft aria-hidden="true" size={14} />
          {t("backToTickets")}
        </Link>
      </p>
      <div className="ticket-detail-eyebrow">
        <span className="ticket-mono">{ticket.number}</span>
        <span aria-hidden="true">·</span>
        <span>{categoryLabel}</span>
        {staffData ? (
          <>
            <span aria-hidden="true">·</span>
            <span className="ticket-priority">
              {t(`priority.${staffData.priority}`)}
            </span>
          </>
        ) : null}
      </div>
      <h1>{ticket.subject}</h1>
      <div className="ticket-detail-submeta">
        {staffData ? (
          <span>
            {staffData.customerName} · {t("roles.customer")}
          </span>
        ) : null}
        <span>
          {t("createdAt")} <LocalDate date={ticket.createdAt} locale={locale} />
        </span>
      </div>
      <div className="ticket-detail-actions">
        <span className={statusClass(ticket.status)}>
          <CircleDot aria-hidden="true" size={11} />
          {statusLabel}
        </span>
      </div>
    </header>
  );

  const conversation = (
    <section
      aria-labelledby="ticket-conversation-heading"
      className="ticket-card ticket-timeline-card"
    >
      <header className="ticket-card__head ticket-timeline-head">
        <MessageSquare aria-hidden="true" size={15} />
        <h2 id="ticket-conversation-heading">
          {customerView ? t("publicConversation") : t("conversation")}
        </h2>
        <span className="ticket-card__spacer" />
        {customerView ? (
          <span className="ticket-timeline-meta">
            {t("customerVisibility")}
          </span>
        ) : null}
        <button
          aria-label={t("refreshConversation")}
          className="ticket-refresh-button"
          disabled={query.isFetching || messagesQuery.isFetching}
          onClick={() => void refresh()}
          type="button"
        >
          <RefreshCw
            aria-hidden="true"
            className={
              query.isFetching || messagesQuery.isFetching
                ? "is-spinning"
                : undefined
            }
            size={13}
          />
          <span>{t("refresh")}</span>
        </button>
      </header>
      <ol className="ticket-timeline">
        {timeline.map((item) =>
          item.kind === "event" ? (
            <li className="ticket-event" key={item.id}>
              <Clock3 aria-hidden="true" size={13} />
              <span>{eventDescription(item.event, t)}</span>
              <span className="ticket-event__time">
                <LocalDate date={item.createdAt} locale={locale} />
              </span>
            </li>
          ) : (
            <li
              className={`ticket-message${"visibility" in item.message && item.message.visibility === "internal" ? " ticket-message--internal" : ""}`}
              key={item.id}
            >
              <span
                aria-hidden="true"
                className={
                  item.message.authorRole === "customer"
                    ? "ticket-message__avatar ticket-message__avatar--customer"
                    : "ticket-message__avatar"
                }
              >
                {[...item.message.authorName][0] ?? "?"}
              </span>
              <div className="ticket-message__body">
                <div className="ticket-message__meta">
                  <strong>{item.message.authorName}</strong>
                  <span>{t(`roles.${item.message.authorRole}`)}</span>
                  {!customerView &&
                  "visibility" in item.message &&
                  item.message.visibility === "internal" ? (
                    <span className="ticket-internal-tag">
                      <LockKeyhole aria-hidden="true" size={11} />
                      {t("internalNote")}
                    </span>
                  ) : null}
                  <span className="ticket-message__time">
                    <LocalDate date={item.createdAt} locale={locale} />
                  </span>
                </div>
                <p className="ticket-message__text">{item.message.body}</p>
              </div>
            </li>
          ),
        )}
      </ol>
      {messagesQuery.isPending ? (
        <p className="ticket-timeline-state" role="status">
          {t("loadingMessages")}
        </p>
      ) : null}
      {messagesQuery.isError && !messagesQuery.data ? (
        <div className="ticket-timeline-state" role="alert">
          <span>{t("messagesLoadError")}</span>
          <button
            className="ticket-button ticket-button--quiet"
            onClick={() => void refresh()}
            type="button"
          >
            {t("list.retry")}
          </button>
        </div>
      ) : null}
      {messagesQuery.hasNextPage ? (
        <div className="ticket-older-messages">
          <button
            className="ticket-button ticket-button--quiet"
            disabled={messagesQuery.isFetchingNextPage}
            onClick={() => void messagesQuery.fetchNextPage()}
            type="button"
          >
            {messagesQuery.isFetchingNextPage
              ? t("loadingOlderMessages")
              : t("loadOlderMessages")}
          </button>
        </div>
      ) : null}
      {customerView ? (
        <PublicReplyComposer
          kind="customer"
          status={ticket.status}
          ticketId={ticket.id}
        />
      ) : (
        <SupportMessageComposer status={ticket.status} ticketId={ticket.id} />
      )}
    </section>
  );

  const information = (
    <aside
      aria-label={t("ticketInformation")}
      className={
        customerView
          ? "ticket-detail-side ticket-detail-side--portal"
          : "ticket-detail-side"
      }
    >
      <section className="ticket-card">
        <header className="ticket-card__head">
          <Tag aria-hidden="true" size={15} />
          <h2>{t("ticketInformation")}</h2>
        </header>
        <dl className="ticket-properties">
          <div>
            <dt>{t("ticketNumber")}</dt>
            <dd className="ticket-mono">{ticket.number}</dd>
          </div>
          <div>
            <dt>{t("statusLabel")}</dt>
            <dd>{statusLabel}</dd>
          </div>
          <div>
            <dt>{t("categoryLabel")}</dt>
            <dd>{categoryLabel}</dd>
          </div>
          {customerView ? (
            <div>
              <dt>{t("assigneeLabel")}</dt>
              <dd>{ticket.assigneeName ?? t("unassigned")}</dd>
            </div>
          ) : null}
          {staffData ? (
            <>
              <div>
                <dt>{t("priorityLabel")}</dt>
                <dd>{t(`priority.${staffData.priority}`)}</dd>
              </div>
              <div>
                <dt>{t("assigneeLabel")}</dt>
                <dd>{staffData.assigneeName ?? t("unassigned")}</dd>
              </div>
              <div>
                <dt>{t("customerLabel")}</dt>
                <dd>{staffData.customerName}</dd>
              </div>
            </>
          ) : null}
          <div>
            <dt>{t("createdAtLabel")}</dt>
            <dd>
              <LocalDate date={ticket.createdAt} locale={locale} />
            </dd>
          </div>
          <div>
            <dt>{t("updatedAtLabel")}</dt>
            <dd>
              <LocalDate date={ticket.updatedAt} locale={locale} />
            </dd>
          </div>
        </dl>
      </section>
      {customerView ? (
        <div className="ticket-notice ticket-notice--privacy">
          <CheckCircle2 aria-hidden="true" size={15} />
          <p>{t("customerDetailPrivacy")}</p>
        </div>
      ) : null}
    </aside>
  );

  if (customerView) {
    return (
      <main className="portal-main ticket-detail-main ticket-detail-main--portal">
        <div className="ticket-detail-layout ticket-detail-layout--portal">
          <div>
            {ticketHeader}
            {customerView && ticket.status === "resolved" ? (
              <div className="ticket-notice ticket-notice--accent ticket-resolved-reply-notice">
                <CheckCircle2 aria-hidden="true" size={15} />
                <p>{t("resolvedReplyNotice")}</p>
              </div>
            ) : null}
            {conversation}
          </div>
          {information}
        </div>
      </main>
    );
  }

  return (
    <main className="desk-detail-main">
      <div className="ticket-detail-layout ticket-detail-layout--staff">
        <div>
          {ticketHeader}
          {conversation}
        </div>
        {information}
      </div>
    </main>
  );
}
