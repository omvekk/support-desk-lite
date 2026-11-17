"use client";

import type { TicketMessages } from "@repo/contracts";
import { cn } from "cn";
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
import { ticketButtonQuietClass } from "../ticket-button-classes";
import { ticketCardClass, ticketCardHeadClass } from "../ticket-card-classes";
import { eventDescription } from "./ticket-detail-format";
import type { TicketTimelineItem } from "./ticket-timeline-merge";

type TicketMessage = TicketMessages["messages"][number];

const refreshButtonClass =
  "ticket-refresh-button min-h-[30px] shrink-0 gap-1.5 rounded-md border-border bg-card px-2 text-[11.5px]! text-muted-foreground hover:bg-secondary hover:text-foreground disabled:cursor-progress disabled:opacity-[0.72]";

const visibilityClass =
  "ticket-timeline-visibility inline-flex items-center gap-1 rounded-[5px] border border-accent-line bg-accent-soft px-1.5 py-[3px] text-[10.5px] whitespace-nowrap text-accent-foreground [@media(max-width:620px)]:min-w-0 [@media(max-width:620px)]:whitespace-normal";

const eventClass =
  "ticket-event flex items-center gap-2 py-2 pr-[18px] pl-[54px] text-[11.5px] leading-[1.4] text-muted-foreground [@media(max-width:620px)]:items-start [@media(max-width:620px)]:px-3 [&>svg]:flex-none [&>svg]:text-[var(--muted-2)]";

const messageAvatarClass =
  "ticket-message__avatar grid size-7 flex-none place-items-center rounded-full bg-avatar-message text-[11px] font-semibold text-avatar-message-ink";

const messageAvatarCustomerClass =
  "ticket-message__avatar ticket-message__avatar--customer grid size-7 flex-none place-items-center rounded-full bg-role-customer-soft text-[11px] font-semibold text-role-customer-chip-ink";

const messageTextClass =
  "ticket-message__text text-[13.5px] leading-[1.7] text-secondary-foreground [overflow-wrap:anywhere] whitespace-pre-wrap";

const supportMessageTextClass =
  "ticket-message__text text-[15.5px] leading-[1.72] text-secondary-foreground [overflow-wrap:anywhere] whitespace-pre-wrap";

const timelineStateClass =
  "ticket-timeline-state flex items-center justify-center gap-2.5 px-4 py-3 text-[12px] text-muted-foreground";

const olderMessagesClass =
  "ticket-older-messages flex items-center justify-center gap-2.5 border-t border-line-soft px-4 py-3 text-[12px] text-muted-foreground";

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
      className={cn(ticketCardClass, "ticket-timeline-card mb-5")}
    >
      <header
        className={cn(ticketCardHeadClass, "ticket-timeline-head min-h-[49px]")}
      >
        <MessageSquare aria-hidden="true" size={15} />
        <h2 id="ticket-conversation-heading">
          {customerView ? t("publicConversation") : t("conversation")}
        </h2>
        {!customerView && messagesFetched ? (
          <span className="ticket-timeline-meta text-[11.5px] text-muted-foreground [@media(max-width:620px)]:hidden">
            {t("messagesShownMeta", {
              count: messages.length,
              internalCount: messages.filter(
                (message) =>
                  "visibility" in message && message.visibility === "internal",
              ).length,
            })}
          </span>
        ) : null}
        <span className="ticket-card__spacer flex-1" />
        {!customerView ? (
          <span className={visibilityClass}>
            <LockKeyhole aria-hidden="true" size={11} />
            {t("staffOnlyNotesVisibility")}
          </span>
        ) : null}
        <Button
          aria-label={t("refreshConversation")}
          className={refreshButtonClass}
          disabled={refreshing}
          onClick={onRefresh}
          type="button"
          variant="outline"
        >
          <RefreshCw
            aria-hidden="true"
            className={
              refreshing
                ? "is-spinning animate-[request-spin_900ms_linear_infinite] motion-reduce:animate-none"
                : undefined
            }
            size={13}
          />
          <span>{t("refresh")}</span>
        </Button>
      </header>
      {refreshError ? (
        <div className={cn(timelineStateClass, "text-danger")} role="alert">
          <span>{refreshError}</span>
          <Button
            className={ticketButtonQuietClass}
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
      <ol className="ticket-timeline m-0 grid list-none px-0 py-1">
        {timeline.map((item, index) => {
          if (item.kind === "event") {
            return (
              <li className={eventClass} key={item.id}>
                <Clock3 aria-hidden="true" size={13} />
                <span>{eventDescription(item.event, t)}</span>
                <span className="ticket-event__time ml-auto font-mono text-[10.5px] whitespace-nowrap text-[var(--muted-2)]">
                  <LocalDate
                    date={item.createdAt}
                    format="time"
                    locale={locale}
                  />
                </span>
              </li>
            );
          }

          const internal =
            "visibility" in item.message &&
            item.message.visibility === "internal";
          const followsMessage = timeline[index - 1]?.kind === "message";
          return (
            <li
              className={cn(
                "ticket-message flex gap-2.5 px-[18px] py-[15px] [@media(max-width:620px)]:gap-2 [@media(max-width:620px)]:px-3 [@media(max-width:620px)]:py-[13px]",
                internal && "ticket-message--internal bg-surface-note",
                (internal || followsMessage) && "border-t",
                followsMessage
                  ? "border-t-line-soft"
                  : internal
                    ? "border-t-warning-line"
                    : undefined,
              )}
              key={item.id}
            >
              <span
                aria-hidden="true"
                className={
                  item.message.authorRole === "customer"
                    ? messageAvatarCustomerClass
                    : messageAvatarClass
                }
              >
                {[...item.message.authorName][0] ?? "?"}
              </span>
              <div className="ticket-message__body min-w-0 flex-1">
                <div className="ticket-message__meta my-0 mt-px mb-2 flex flex-wrap items-center gap-[4px_8px]">
                  <strong
                    className={
                      customerView
                        ? "text-[12.5px] font-semibold text-foreground"
                        : "text-[13.5px] font-semibold text-foreground"
                    }
                  >
                    {item.message.authorName}
                  </strong>
                  <span className="text-[11px] text-muted-foreground">
                    {t(`roles.${item.message.authorRole}`)}
                  </span>
                  {!customerView && internal ? (
                    <span className="ticket-internal-tag inline-flex items-center gap-[3px] rounded-[4px] bg-warning-soft px-[5px] py-0.5 text-warning">
                      <LockKeyhole aria-hidden="true" size={11} />
                      {t("internalNote")}
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      "ticket-message__time text-[var(--muted-2)] [@media(max-width:620px)]:ml-0 [@media(max-width:620px)]:basis-full",
                      customerView ? "ml-auto" : "ml-0 text-[12px]",
                    )}
                  >
                    <LocalDate date={item.createdAt} locale={locale} />
                  </span>
                </div>
                <p
                  className={
                    customerView ? messageTextClass : supportMessageTextClass
                  }
                >
                  {item.message.body}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {messagesPending ? (
        <p className={timelineStateClass} role="status">
          {t("loadingMessages")}
        </p>
      ) : null}
      {messagesFetchedEmpty ? (
        <div className={cn(timelineStateClass, "text-danger")} role="alert">
          <span>{t("messagesLoadError")}</span>
          <Button
            className={ticketButtonQuietClass}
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
        <div className={olderMessagesClass}>
          <Button
            className={ticketButtonQuietClass}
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
