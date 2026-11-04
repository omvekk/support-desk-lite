"use client";

import type {
  TicketCategory,
  TicketDetail,
  TicketPriority,
  TicketStatus,
} from "@repo/contracts";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CircleDot,
  Clock3,
  Copy,
  LoaderCircle,
  LockKeyhole,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo, useRef, useState } from "react";
import { LocalDate } from "@/components/local-date";
import { PublicReplyComposer } from "@/components/public-reply-composer";
import { SupportMessageComposer } from "@/components/support-message-composer";
import { TicketAnalysisPanel } from "@/components/ticket-analysis-panel";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { clientEnv } from "@/config/env.client";
import {
  ApiHttpError,
  ApiNetworkError,
  closeResolvedTicket,
  resubmitTicketAnalysis,
  startOrReopenTicket,
  updateTicketAssignee,
  updateTicketFields,
} from "@/lib/api-client";
import { currentUserQueryOptions } from "@/lib/current-user-query";
import {
  ticketAssignableAgentsQueryOptions,
  ticketDetailQueryKey,
  ticketDetailQueryOptions,
  ticketListQueryKey,
  ticketMessagesQueryKey,
  ticketMessagesQueryOptions,
} from "@/lib/ticket-query";
import "./ticket-workflows.css";
import "./ticket-select.css";

type WorkspaceKind = "customer" | "support";
type TimelineEvent = TicketDetail["events"][number];
const ticketCategories: TicketCategory[] = [
  "account",
  "usage",
  "technical",
  "billing",
  "feature",
  "other",
];
const ticketPriorities: TicketPriority[] = ["low", "medium", "high"];

export function TicketDetailLoading() {
  const t = useTranslations("tickets");

  return (
    <main aria-live="polite" className="ticket-detail-loading" role="status">
      {t("loading")}
    </main>
  );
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
  if (event.type === "assigned") {
    if (event.previousAssigneeName && event.assigneeName) {
      return t("events.reassigned", {
        from: event.previousAssigneeName,
        to: event.assigneeName,
      });
    }
    if (event.previousAssigneeName) {
      return t("events.unassigned", { name: event.previousAssigneeName });
    }
    if (event.assigneeName)
      return t("events.assigned", { name: event.assigneeName });
    return t("events.assignedWithoutName");
  }
  return t("events.assignedWithoutName");
}

export function TicketDetailWorkspace({
  ticketId,
  kind,
}: {
  ticketId: string;
  kind: WorkspaceKind;
}) {
  const t = useTranslations("tickets");
  const tAnalysis = useTranslations("tickets.analysis");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const currentUser = useQuery(currentUserQueryOptions());
  const userId = currentUser.data?.id ?? "";
  const writesAllowed = currentUser.data?.businessWritesAllowed ?? false;
  const [replyRequiredStatus, setReplyRequiredStatus] = useState<
    "waiting_customer" | "resolved" | null
  >(null);
  const [replySuggestionRequest, setReplySuggestionRequest] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const [copyLinkStatus, setCopyLinkStatus] = useState<
    "copied" | "failed" | null
  >(null);
  const replySuggestionRequestId = useRef(0);
  const [pendingAssignee, setPendingAssignee] = useState<{
    ticketId: string;
    assigneeId: string | null;
  } | null>(null);
  const [pendingCategory, setPendingCategory] = useState<TicketCategory | null>(
    null,
  );
  const [pendingPriority, setPendingPriority] = useState<TicketPriority | null>(
    null,
  );
  const closeDialogRef = useRef<HTMLDialogElement>(null);

  const requestReplySuggestion = useCallback((text: string) => {
    replySuggestionRequestId.current += 1;
    setReplySuggestionRequest({
      id: replySuggestionRequestId.current,
      text,
    });
  }, []);
  const clearReplySuggestionRequest = useCallback(() => {
    setReplySuggestionRequest(null);
  }, []);
  const query = useQuery(ticketDetailQueryOptions(userId, ticketId));
  const detail = query.data;
  const assignableAgentsQuery = useQuery(
    ticketAssignableAgentsQueryOptions(
      userId,
      ticketId,
      Boolean(
        detail?.viewerRole === "admin" &&
          detail.ticket.status !== "closed" &&
          writesAllowed,
      ),
    ),
  );
  const messagesQuery = useInfiniteQuery(
    ticketMessagesQueryOptions(userId, ticketId),
  );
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

  const invalidateTicket = useCallback(async () => {
    const invalidations = [
      queryClient.invalidateQueries({
        queryKey: ticketDetailQueryKey(userId, ticketId),
      }),
      queryClient.invalidateQueries({
        queryKey: ticketMessagesQueryKey(userId, ticketId),
      }),
    ];
    if (userId) {
      invalidations.push(
        queryClient.invalidateQueries({
          queryKey: ticketListQueryKey(userId, 1, null).slice(0, 3),
        }),
      );
    }
    await Promise.all(invalidations);
  }, [queryClient, ticketId, userId]);

  const statusMutation = useMutation({
    mutationFn: () =>
      startOrReopenTicket(clientEnv.NEXT_PUBLIC_API_URL, ticketId, {
        status: "in_progress",
      }),
    onSuccess: invalidateTicket,
  });
  const closeMutation = useMutation({
    mutationFn: () =>
      closeResolvedTicket(clientEnv.NEXT_PUBLIC_API_URL, ticketId),
    onSuccess: async () => {
      closeDialogRef.current?.close();
      await invalidateTicket();
    },
  });
  const assignmentMutation = useMutation({
    mutationFn: (assigneeId: string | null) =>
      updateTicketAssignee(clientEnv.NEXT_PUBLIC_API_URL, ticketId, {
        assigneeId,
      }),
    onSuccess: async () => {
      setPendingAssignee(null);
      await invalidateTicket();
    },
    onError: () => setPendingAssignee(null),
  });
  const categoryMutation = useMutation({
    mutationFn: (category: TicketCategory) =>
      updateTicketFields(clientEnv.NEXT_PUBLIC_API_URL, ticketId, { category }),
    onSuccess: async () => {
      setPendingCategory(null);
      await invalidateTicket();
    },
  });
  const priorityMutation = useMutation({
    mutationFn: (priority: TicketPriority) =>
      updateTicketFields(clientEnv.NEXT_PUBLIC_API_URL, ticketId, { priority }),
    onSuccess: async () => {
      setPendingPriority(null);
      await invalidateTicket();
    },
  });
  const resubmitAnalysisMutation = useMutation({
    mutationFn: () =>
      resubmitTicketAnalysis(clientEnv.NEXT_PUBLIC_API_URL, ticketId),
    onSuccess: async () => {
      await query.refetch();
    },
    onError: async () => {
      await query.refetch();
    },
  });

  const actionErrorMessage = (error: unknown) => {
    if (error instanceof ApiHttpError && error.code === "READ_ONLY_MODE") {
      return t("errors.replyReadOnly");
    }
    if (error instanceof ApiHttpError && error.status === 401) {
      return t("errors.sessionExpired");
    }
    if (error instanceof ApiHttpError && error.status === 403) {
      return t("errors.statusForbidden");
    }
    if (error instanceof ApiHttpError && error.status === 409) {
      return t("errors.statusConflict");
    }
    if (error instanceof ApiNetworkError) return t("errors.network");
    return t("errors.statusChange");
  };

  const assignmentErrorMessage = (error: unknown) => {
    if (error instanceof ApiHttpError && error.code === "INVALID_ASSIGNEE") {
      return t("errors.assignmentInvalid");
    }
    if (error instanceof ApiHttpError && error.code === "READ_ONLY_MODE") {
      return t("errors.assignmentReadOnly");
    }
    if (error instanceof ApiHttpError && error.status === 401) {
      return t("errors.sessionExpired");
    }
    if (error instanceof ApiHttpError && error.status === 403) {
      return t("errors.assignmentForbidden");
    }
    if (error instanceof ApiHttpError && error.status === 404) {
      return t("errors.assignmentNotFound");
    }
    if (error instanceof ApiHttpError && error.status === 409) {
      return t("errors.assignmentConflict");
    }
    if (error instanceof ApiNetworkError) return t("errors.network");
    return t("errors.assignment");
  };

  const fieldErrorMessage = (error: unknown) => {
    if (error instanceof ApiHttpError && error.code === "READ_ONLY_MODE") {
      return t("fields.errors.readOnly");
    }
    if (error instanceof ApiHttpError && error.status === 401) {
      return t("errors.sessionExpired");
    }
    if (error instanceof ApiHttpError && error.status === 403) {
      return t("fields.errors.forbidden");
    }
    if (error instanceof ApiHttpError && error.status === 404) {
      return t("fields.errors.notFound");
    }
    if (error instanceof ApiHttpError && error.status === 409) {
      return t("fields.errors.conflict");
    }
    if (error instanceof ApiNetworkError) return t("errors.network");
    return t("fields.errors.save");
  };

  const analysisRetryErrorMessage = (error: unknown) => {
    if (error instanceof ApiHttpError && error.code === "READ_ONLY_MODE") {
      return tAnalysis("retryReadOnly");
    }
    if (error instanceof ApiHttpError && error.status === 401) {
      return t("errors.sessionExpired");
    }
    if (error instanceof ApiHttpError && error.status === 403) {
      return tAnalysis("retryForbidden");
    }
    if (error instanceof ApiHttpError && error.status === 404) {
      return tAnalysis("retryNotFound");
    }
    if (error instanceof ApiHttpError && error.status === 409) {
      return tAnalysis("retryConflict");
    }
    if (error instanceof ApiNetworkError) return t("errors.network");
    return tAnalysis("retryError");
  };

  const refresh = useCallback(async () => {
    await Promise.all([query.refetch(), messagesQuery.refetch()]);
  }, [messagesQuery, query]);

  const copyTicketLink = async () => {
    let copied = false;
    try {
      const url = window.location.href;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        copied = true;
      } else {
        const input = document.createElement("textarea");
        input.value = url;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.append(input);
        try {
          input.select();
          copied = document.execCommand("copy");
        } finally {
          input.remove();
        }
      }
    } catch {
      copied = false;
    }
    setCopyLinkStatus(copied ? "copied" : "failed");
  };

  if (currentUser.isError || query.isError) {
    return (
      <main
        className={
          kind === "customer"
            ? "mx-auto w-full max-w-[1080px] flex-1 px-6 pt-[30px] pb-16 max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-[52px]"
            : "mx-auto w-full flex-1 px-6 pt-[26px] pb-[52px] max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-11"
        }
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
    return <TicketDetailLoading />;
  }

  const ticket = detail.ticket;
  const customerView = detail.viewerRole === "customer";
  const statusLabel = t(`status.${ticket.status}`);
  const categoryLabel = t(`category.${ticket.category}`);
  const backHref = customerView ? "/portal/tickets" : "/desk/tickets";
  const staffData = detail.viewerRole === "customer" ? null : detail.ticket;
  const staffAnalysis =
    detail.viewerRole === "customer" ? null : detail.analysis;
  const selectedAssigneeId =
    pendingAssignee?.ticketId === ticketId
      ? pendingAssignee.assigneeId
      : (staffData?.assigneeId ?? null);
  const hasCurrentAssigneeOption = Boolean(
    staffData?.assigneeId &&
      !assignableAgentsQuery.data?.agents.some(
        (agent) => agent.id === staffData.assigneeId,
      ),
  );
  const fieldStatus = (
    field: "category" | "priority",
    value: TicketCategory | TicketPriority,
    confirmed: boolean,
    pendingChanged: boolean,
    isSaving: boolean,
    onConfirm: () => void,
  ) => {
    const closed = ticket.status === "closed";
    const suggestion =
      staffAnalysis?.status === "completed"
        ? (staffAnalysis[field] ?? null)
        : null;

    let kind: "closed" | "confirmed" | "synced" | "manual" | "pending";
    let main: string;
    let note: string;
    let actionLabel: string | null = null;

    if (closed) {
      kind = "closed";
      main = t("fields.closed");
      note = confirmed
        ? t("fields.confirmedReadOnlyField")
        : t("fields.readOnlyField");
    } else if (confirmed && !pendingChanged) {
      kind = "confirmed";
      main = t("fields.confirmed");
      note = t("fields.confirmedNote");
    } else if (suggestion !== null && suggestion === value) {
      kind = "synced";
      main = t("fields.aiWrote");
      note = canUpdateFields
        ? t("fields.awaitingConfirmation")
        : t("fields.awaitingConfirmationReadOnly");
      actionLabel = t("fields.confirm");
    } else if (suggestion !== null) {
      kind = "manual";
      main = t("fields.differsFromAi");
      note = canUpdateFields
        ? t("fields.unconfirmed")
        : t("fields.unconfirmedReadOnly");
      actionLabel = t("fields.confirmCurrent");
    } else {
      kind = "pending";
      main = t("fields.unconfirmed");
      note =
        staffAnalysis?.status === "failed"
          ? t("fields.analysisFailed")
          : t("fields.awaitingAnalysis");
      actionLabel = t("fields.confirm");
    }

    const Icon = {
      closed: LockKeyhole,
      confirmed: CheckCircle2,
      synced: Sparkles,
      manual: AlertCircle,
      pending: CircleDot,
    }[kind];
    const actionAriaLabel =
      actionLabel === t("fields.confirmCurrent")
        ? field === "category"
          ? t("fields.confirmCurrentCategory")
          : t("fields.confirmCurrentPriority")
        : field === "category"
          ? t("fields.confirmCategory")
          : t("fields.confirmPriority");

    return (
      <div aria-live="polite" className={`ticket-field-state is-${kind}`}>
        <span className="ticket-field-state__main">
          <Icon aria-hidden="true" size={12} />
          <span>{main}</span>
        </span>
        <span className="ticket-field-state__note">{note}</span>
        {actionLabel && canUpdateFields ? (
          <Button
            aria-busy={isSaving}
            aria-label={actionAriaLabel}
            className="ticket-field-confirm"
            disabled={isSaving}
            onClick={onConfirm}
            type="button"
          >
            {isSaving ? (
              <LoaderCircle
                aria-hidden="true"
                className="request-spinner"
                size={12}
              />
            ) : null}
            {isSaving ? t("fields.saving") : actionLabel}
          </Button>
        ) : null}
      </div>
    );
  };

  const canChangeStatus =
    writesAllowed &&
    ticket.status !== "closed" &&
    (detail.viewerRole === "admin" ||
      (detail.viewerRole === "agent" && staffData?.assigneeId === userId));
  const canResubmitAnalysis = Boolean(
    writesAllowed &&
      ticket.status !== "closed" &&
      staffData &&
      (detail.viewerRole === "admin" ||
        (detail.viewerRole === "agent" && staffData.assigneeId === userId)),
  );
  const canUpdateFields = Boolean(
    writesAllowed &&
      ticket.status !== "closed" &&
      staffData &&
      (detail.viewerRole === "admin" ||
        (detail.viewerRole === "agent" && staffData.assigneeId === userId)),
  );
  const statusChoices: TicketStatus[] =
    ticket.status === "open"
      ? ["open", "in_progress", "waiting_customer", "resolved"]
      : ticket.status === "in_progress"
        ? ["in_progress", "waiting_customer", "resolved"]
        : ticket.status === "waiting_customer"
          ? ["waiting_customer", "in_progress", "resolved"]
          : ticket.status === "resolved"
            ? ["resolved", "in_progress"]
            : ["closed"];

  const ticketHeader = (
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
            onClick={() => void copyTicketLink()}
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
            onClick={() => closeDialogRef.current?.showModal()}
            type="button"
          >
            <CheckCircle2 aria-hidden="true" size={14} />
            {t("confirmResolved")}
          </Button>
        ) : null}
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
        {!customerView && messagesQuery.isFetched && messagesQuery.data ? (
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
        </Button>
      </header>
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
      {messagesQuery.isPending && !messagesQuery.isFetched ? (
        <p className="ticket-timeline-state" role="status">
          {t("loadingMessages")}
        </p>
      ) : null}
      {messagesQuery.isFetched && !messagesQuery.data ? (
        <div className="ticket-timeline-state" role="alert">
          <span>{t("messagesLoadError")}</span>
          <Button
            className="ticket-button ticket-button--quiet"
            aria-busy={messagesQuery.isFetching}
            aria-live="polite"
            disabled={messagesQuery.isFetching}
            onClick={() => void refresh()}
            type="button"
          >
            {messagesQuery.isFetching ? (
              <LoaderCircle
                aria-hidden="true"
                className="request-spinner"
                size={14}
              />
            ) : null}
            {messagesQuery.isFetching ? t("list.retrying") : t("list.retry")}
          </Button>
        </div>
      ) : null}
      {messagesQuery.hasNextPage ? (
        <div className="ticket-older-messages">
          <Button
            className="ticket-button ticket-button--quiet"
            disabled={messagesQuery.isFetchingNextPage}
            onClick={() => void messagesQuery.fetchNextPage()}
            type="button"
          >
            {messagesQuery.isFetchingNextPage
              ? t("loadingOlderMessages")
              : t("loadOlderMessages")}
          </Button>
        </div>
      ) : null}
      {customerView ? (
        <PublicReplyComposer
          kind="customer"
          status={ticket.status}
          ticketId={ticket.id}
        />
      ) : (
        <SupportMessageComposer
          onClearStatusRequest={() => setReplyRequiredStatus(null)}
          onReplySuggestionHandled={clearReplySuggestionRequest}
          replyRequiredStatus={replyRequiredStatus}
          replySuggestionRequest={replySuggestionRequest}
          status={ticket.status}
          ticketId={ticket.id}
        />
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
          {staffData ? (
            <>
              <span className="ticket-card__spacer" />
              <span className="ticket-soft-tag">
                {ticket.status === "closed"
                  ? t("closedReadOnly")
                  : writesAllowed
                    ? t("changesSaveAutomatically")
                    : t("ticketReadOnly")}
              </span>
            </>
          ) : null}
        </header>
        <dl className="ticket-properties">
          {customerView ? (
            <div>
              <dt>{t("ticketNumber")}</dt>
              <dd className="ticket-mono">{ticket.number}</dd>
            </div>
          ) : null}
          <div>
            <dt>{t("statusLabel")}</dt>
            <dd>
              {canChangeStatus ? (
                <>
                  <Select
                    items={statusChoices.map((choice) => ({
                      value: choice,
                      label: t(`status.${choice}`),
                    }))}
                    value={ticket.status}
                    onValueChange={(value) => {
                      if (!value) return;
                      const nextStatus = value as TicketStatus;
                      if (
                        nextStatus === "waiting_customer" ||
                        nextStatus === "resolved"
                      ) {
                        setReplyRequiredStatus(nextStatus);
                      } else if (
                        nextStatus === "in_progress" &&
                        ticket.status !== "in_progress"
                      ) {
                        setReplyRequiredStatus(null);
                        statusMutation.mutate();
                      }
                    }}
                    disabled={statusMutation.isPending}
                  >
                    <SelectTrigger
                      aria-describedby="ticket-status-hint"
                      aria-busy={statusMutation.isPending}
                      aria-label={t("statusLabel")}
                      className="ticket-status-select w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent align="start" alignItemWithTrigger={false}>
                      {statusChoices.map((choice) => (
                        <SelectItem key={choice} value={choice}>
                          {t(`status.${choice}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span
                    className="ticket-status-hint"
                    id="ticket-status-hint"
                    role="status"
                  >
                    {statusMutation.isPending ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="request-spinner"
                        size={12}
                      />
                    ) : null}
                    {statusMutation.isPending
                      ? t("statusSaving")
                      : t("statusReplyChangeHint")}
                  </span>
                  {statusMutation.error ? (
                    <span className="ticket-field-error" role="alert">
                      {actionErrorMessage(statusMutation.error)}
                    </span>
                  ) : null}
                </>
              ) : customerView ? (
                <span className={statusClass(ticket.status)}>
                  <CircleDot aria-hidden="true" size={11} />
                  {statusLabel}
                </span>
              ) : (
                statusLabel
              )}
            </dd>
          </div>
          <div>
            <dt>{t("categoryLabel")}</dt>
            <dd>
              {staffData && canUpdateFields ? (
                <>
                  <Select
                    items={ticketCategories.map((category) => ({
                      value: category,
                      label: t(`category.${category}`),
                    }))}
                    value={pendingCategory ?? staffData.category}
                    onValueChange={(value) => {
                      if (value) setPendingCategory(value as TicketCategory);
                    }}
                    disabled={categoryMutation.isPending}
                  >
                    <SelectTrigger
                      aria-label={t("categoryLabel")}
                      className="ticket-status-select w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent align="start" alignItemWithTrigger={false}>
                      {ticketCategories.map((category) => (
                        <SelectItem key={category} value={category}>
                          {t(`category.${category}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldStatus(
                    "category",
                    pendingCategory ?? staffData.category,
                    staffData.categoryManuallyConfirmed,
                    pendingCategory !== null &&
                      pendingCategory !== staffData.category,
                    categoryMutation.isPending,
                    () =>
                      categoryMutation.mutate(
                        pendingCategory ?? staffData.category,
                      ),
                  )}
                  {categoryMutation.error ? (
                    <span className="ticket-field-error" role="alert">
                      {fieldErrorMessage(categoryMutation.error)}
                    </span>
                  ) : null}
                </>
              ) : (
                <>
                  {categoryLabel}
                  {staffData
                    ? fieldStatus(
                        "category",
                        staffData.category,
                        staffData.categoryManuallyConfirmed,
                        false,
                        false,
                        () => {},
                      )
                    : null}
                </>
              )}
            </dd>
          </div>
          {customerView ? (
            <div>
              <dt>{t("assigneeLabel")}</dt>
              <dd>
                {ticket.assigneeName ? (
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span aria-hidden="true" className="ticket-assignee-avatar">
                      {[...ticket.assigneeName][0] ?? "?"}
                    </span>
                    <span>{ticket.assigneeName}</span>
                  </span>
                ) : (
                  t("unassigned")
                )}
              </dd>
            </div>
          ) : null}
          {staffData ? (
            <>
              <div>
                <dt>{t("priorityLabel")}</dt>
                <dd>
                  {canUpdateFields ? (
                    <>
                      <Select
                        items={ticketPriorities.map((priority) => ({
                          value: priority,
                          label: t(`priority.${priority}`),
                        }))}
                        value={pendingPriority ?? staffData.priority}
                        onValueChange={(value) => {
                          if (value)
                            setPendingPriority(value as TicketPriority);
                        }}
                        disabled={priorityMutation.isPending}
                      >
                        <SelectTrigger
                          aria-label={t("priorityLabel")}
                          className="ticket-status-select w-full"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent
                          align="start"
                          alignItemWithTrigger={false}
                        >
                          {ticketPriorities.map((priority) => (
                            <SelectItem key={priority} value={priority}>
                              {t(`priority.${priority}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {fieldStatus(
                        "priority",
                        pendingPriority ?? staffData.priority,
                        staffData.priorityManuallyConfirmed,
                        pendingPriority !== null &&
                          pendingPriority !== staffData.priority,
                        priorityMutation.isPending,
                        () =>
                          priorityMutation.mutate(
                            pendingPriority ?? staffData.priority,
                          ),
                      )}
                      {priorityMutation.error ? (
                        <span className="ticket-field-error" role="alert">
                          {fieldErrorMessage(priorityMutation.error)}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <>
                      {t(`priority.${staffData.priority}`)}
                      {fieldStatus(
                        "priority",
                        staffData.priority,
                        staffData.priorityManuallyConfirmed,
                        false,
                        false,
                        () => {},
                      )}
                    </>
                  )}
                </dd>
              </div>
              <div>
                <dt>{t("assigneeLabel")}</dt>
                <dd>
                  {detail.viewerRole === "admin" &&
                  writesAllowed &&
                  ticket.status !== "closed" ? (
                    <>
                      <Select
                        items={[
                          { value: "unassigned", label: t("unassigned") },
                          ...(hasCurrentAssigneeOption && staffData.assigneeId
                            ? [
                                {
                                  value: staffData.assigneeId,
                                  label: `${staffData.assigneeName ?? t("unassigned")} — ${t("assignmentUnavailable")}`,
                                },
                              ]
                            : []),
                          ...(assignableAgentsQuery.data?.agents ?? []).map(
                            (agent) => ({ value: agent.id, label: agent.name }),
                          ),
                        ]}
                        value={selectedAssigneeId ?? "unassigned"}
                        onValueChange={(value) => {
                          const assigneeId =
                            value === "unassigned" ? null : value;
                          if (assigneeId === staffData.assigneeId) return;
                          setPendingAssignee({ ticketId, assigneeId });
                          assignmentMutation.mutate(assigneeId);
                        }}
                        disabled={
                          assignmentMutation.isPending ||
                          assignableAgentsQuery.isPending ||
                          assignableAgentsQuery.isError
                        }
                      >
                        <SelectTrigger
                          aria-label={t("assigneeLabel")}
                          className="ticket-status-select w-full"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent
                          align="start"
                          alignItemWithTrigger={false}
                        >
                          <SelectItem value="unassigned">
                            {t("unassigned")}
                          </SelectItem>
                          {hasCurrentAssigneeOption && staffData.assigneeId ? (
                            <SelectItem disabled value={staffData.assigneeId}>
                              {staffData.assigneeName ?? t("unassigned")} —{" "}
                              {t("assignmentUnavailable")}
                            </SelectItem>
                          ) : null}
                          {(assignableAgentsQuery.data?.agents ?? []).map(
                            (agent) => (
                              <SelectItem key={agent.id} value={agent.id}>
                                {agent.name}
                              </SelectItem>
                            ),
                          )}
                        </SelectContent>
                      </Select>
                      {assignmentMutation.isPending ? (
                        <span className="ticket-status-hint" role="status">
                          <LoaderCircle
                            aria-hidden="true"
                            className="request-spinner"
                            size={12}
                          />
                          {t("assignmentSaving")}
                        </span>
                      ) : null}
                      {assignableAgentsQuery.isError ? (
                        <span className="ticket-field-error" role="alert">
                          {t("errors.assignmentOptions")}
                        </span>
                      ) : null}
                      {assignmentMutation.error ? (
                        <span className="ticket-field-error" role="alert">
                          {assignmentErrorMessage(assignmentMutation.error)}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <div
                      className={`ticket-assignee-current${staffData.assigneeName ? "" : " ticket-assignee-current--unassigned"}`}
                    >
                      {staffData.assigneeName ? (
                        <span
                          aria-hidden="true"
                          className="ticket-assignee-avatar"
                        >
                          {[...staffData.assigneeName][0] ?? "?"}
                        </span>
                      ) : null}
                      <span>{staffData.assigneeName ?? t("unassigned")}</span>
                    </div>
                  )}
                </dd>
              </div>
              <div>
                <dt>{t("customerLabel")}</dt>
                <dd>
                  <span className="ticket-customer-summary">
                    <span aria-hidden="true" className="ticket-customer-avatar">
                      {[...staffData.customerName][0] ?? "?"}
                    </span>
                    <span>{staffData.customerName}</span>
                  </span>
                </dd>
              </div>
              <div>
                <dt>{t("ticketNumber")}</dt>
                <dd className="ticket-mono">{ticket.number}</dd>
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
              <LocalDate
                date={ticket.updatedAt}
                format={customerView ? "shortDateTime" : "relative"}
                locale={locale}
              />
            </dd>
          </div>
        </dl>
        {staffData && ticket.status !== "closed" ? (
          <footer className="ticket-card__foot">
            <ShieldCheck aria-hidden="true" size={12} />
            {t("fields.note")}
          </footer>
        ) : null}
      </section>
      {staffData ? (
        <TicketAnalysisPanel
          analysis={staffAnalysis}
          canResubmitAnalysis={canResubmitAnalysis}
          isResubmitting={resubmitAnalysisMutation.isPending}
          onInsertSuggestion={requestReplySuggestion}
          onRetryAnalysis={() => resubmitAnalysisMutation.mutate()}
          retryError={
            resubmitAnalysisMutation.error
              ? analysisRetryErrorMessage(resubmitAnalysisMutation.error)
              : null
          }
          status={ticket.status}
          writesAllowed={writesAllowed}
        />
      ) : null}
    </aside>
  );

  if (customerView) {
    return (
      <main className="mx-auto w-full max-w-none flex-1 px-6 pt-7 pb-16 max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-[52px]">
        <div className="ticket-detail-portal mx-auto w-full max-w-[940px]">
          {ticketHeader}
          <div className="ticket-detail-layout ticket-detail-layout--portal grid w-full items-start">
            <div>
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
        </div>
        <dialog
          aria-labelledby="ticket-close-dialog-title"
          className="ticket-confirm-dialog"
          onCancel={(event) => {
            if (closeMutation.isPending) event.preventDefault();
          }}
          ref={closeDialogRef}
        >
          <h2 id="ticket-close-dialog-title">{t("confirmResolvedTitle")}</h2>
          <p>{t("confirmResolvedDescription")}</p>
          {closeMutation.error ? (
            <p className="ticket-field-error" role="alert">
              {actionErrorMessage(closeMutation.error)}
            </p>
          ) : null}
          <div className="ticket-confirm-dialog__actions">
            <Button
              className="ticket-button ticket-button--quiet"
              disabled={closeMutation.isPending}
              onClick={() => closeDialogRef.current?.close()}
              type="button"
            >
              {t("cancel")}
            </Button>
            <Button
              className="ticket-button ticket-button--ink"
              aria-busy={closeMutation.isPending}
              aria-live="polite"
              disabled={closeMutation.isPending}
              onClick={() => closeMutation.mutate()}
              type="button"
            >
              {closeMutation.isPending ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="request-spinner"
                  size={14}
                />
              ) : null}
              {closeMutation.isPending
                ? t("closingTicket")
                : t("confirmResolved")}
            </Button>
          </div>
        </dialog>
      </main>
    );
  }

  return (
    <main className="ticket-detail-main mx-auto w-full flex-1">
      <div className="ticket-detail-layout ticket-detail-layout--support mx-auto grid w-full items-start">
        <div>
          {ticketHeader}
          {conversation}
        </div>
        {information}
      </div>
    </main>
  );
}
