"use client";

import type { TicketMessages } from "@repo/contracts";
import {
  Clock3,
  LoaderCircle,
  LockKeyhole,
  MessageSquare,
  RefreshCw,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { LocalDate } from "@/components/local-date";
import { Button } from "@/components/ui/button";
import { eventDescription } from "./ticket-detail-format";
import type { TicketTimelineItem } from "./ticket-timeline-merge";

type TicketMessage = TicketMessages["messages"][number];

/**
 * Conversation card: merged event/message timeline, message pagination
 * feedback, refresh, and the composer slot supplied by the workspace.
 */
export function TicketTimeline({
  customerView,
  timeline,
  messages,
  locale,
  detailRefreshing,
  messagesPending,
  messagesFetched,
  messagesFetchedEmpty,
  messagesRefreshing,
  hasNextPage,
  isFetchingNextPage,
  onRefresh,
  onLoadOlder,
  refreshError,
  children,
}: {
  customerView: boolean;
  timeline: TicketTimelineItem[];
  messages: TicketMessage[];
  locale: string;
  detailRefreshing: boolean;
  messagesPending: boolean;
  messagesFetched: boolean;
  messagesFetchedEmpty: boolean;
  messagesRefreshing: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onRefresh: () => void;
  onLoadOlder: () => void;
  refreshError: string | null;
  children: ReactNode;
}) {
  const t = useTranslations("tickets");
  const refreshing = detailRefreshing || messagesRefreshing;

  return (
    <section
      aria-labelledby="ticket-conversation-heading"
      className="ticket-card ticket-timeline-card"
    >
      <header className="ticket-card__head ticket-timeline-head">
        <MessageSquare aria-hidden="true" size={15} />
        <h2 id="ticket-conversation-heading">
          {customerView ? t("publicConversation") : t("conversation")}
        </h2>
        {!customerView && messagesFetched ? (
          <span className="ticket-timeline-meta">
            {t("messagesShownMeta", {
              count: messages.length,
              internalCount: messages.filter(
                (message) =>
                  "visibility" in message && message.visibility === "internal",
              ).length,
            })}
          </span>
        ) : null}
        <span className="ticket-card__spacer" />
        {!customerView ? (
          <span className="ticket-timeline-visibility">
            <LockKeyhole aria-hidden="true" size={11} />
            {t("staffOnlyNotesVisibility")}
          </span>
        ) : null}
        <Button
          aria-label={t("refreshConversation")}
          className="ticket-refresh-button"
          disabled={refreshing}
          onClick={onRefresh}
          type="button"
        >
          <RefreshCw
            aria-hidden="true"
            className={refreshing ? "is-spinning" : undefined}
            size={13}
          />
          <span>{t("refresh")}</span>
        </Button>
      </header>
      {refreshError ? (
        <div className="ticket-timeline-state" role="alert">
          <span>{refreshError}</span>
          <Button
            className="ticket-button ticket-button--quiet"
            aria-busy={refreshing}
            aria-live="polite"
            disabled={refreshing}
            onClick={onRefresh}
            type="button"
          >
            {refreshing ? (
              <LoaderCircle
                aria-hidden="true"
                className="request-spinner"
                size={14}
              />
            ) : null}
            {refreshing ? t("list.retrying") : t("list.retry")}
          </Button>
        </div>
      ) : null}
      <ol className="ticket-timeline">
        {timeline.map((item) =>
          item.kind === "event" ? (
            <li className="ticket-event" key={item.id}>
              <Clock3 aria-hidden="true" size={13} />
              <span>{eventDescription(item.event, t)}</span>
              <span className="ticket-event__time">
                <LocalDate
                  date={item.createdAt}
                  format="time"
                  locale={locale}
                />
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
      {messagesPending ? (
        <p className="ticket-timeline-state" role="status">
          {t("loadingMessages")}
        </p>
      ) : null}
      {messagesFetchedEmpty ? (
        <div className="ticket-timeline-state" role="alert">
          <span>{t("messagesLoadError")}</span>
          <Button
            className="ticket-button ticket-button--quiet"
            aria-busy={messagesRefreshing}
            aria-live="polite"
            disabled={messagesRefreshing}
            onClick={onRefresh}
            type="button"
          >
            {messagesRefreshing ? (
              <LoaderCircle
                aria-hidden="true"
                className="request-spinner"
                size={14}
              />
            ) : null}
            {messagesRefreshing ? t("list.retrying") : t("list.retry")}
          </Button>
        </div>
      ) : null}
      {hasNextPage ? (
        <div className="ticket-older-messages">
          <Button
            className="ticket-button ticket-button--quiet"
            disabled={isFetchingNextPage}
            onClick={onLoadOlder}
            type="button"
          >
            {isFetchingNextPage
              ? t("loadingOlderMessages")
              : t("loadOlderMessages")}
          </Button>
        </div>
      ) : null}
      {children}
    </section>
  );
}
