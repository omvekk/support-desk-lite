"use client";

import type { TicketStatus } from "@repo/contracts";
import { cn } from "cn";
import { CheckCircle2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useRef, useState } from "react";
import { TicketAnalysisPanel } from "../analysis/ticket-analysis-panel";
import { PublicReplyComposer } from "../conversation/public-reply-composer";
import { SupportMessageComposer } from "../conversation/support-message-composer";
import {
  ticketAccentNoticeClass,
  ticketNoticeClass,
} from "../ticket-card-classes";
import { CloseTicketDialog } from "./close-ticket-dialog";
import type { TicketDemoAction } from "./ticket-detail-action-gate";
import { TicketDetailError } from "./ticket-detail-error";
import {
  actionErrorMessage,
  analysisRetryErrorMessage,
  detailRefreshErrorMessage,
  isProtectedDetailReadError,
  isTransientDetailReadError,
  messagesRefreshErrorMessage,
} from "./ticket-detail-errors";
import { TicketDetailHeader } from "./ticket-detail-header";
import { TicketDetailLoading } from "./ticket-detail-loading";
import {
  ticketDetailAccess,
  ticketStatusChoices,
} from "./ticket-detail-permissions";
import { TicketDetailProperties } from "./ticket-detail-properties";
import { TicketInformationPanel } from "./ticket-information-panel";
import { TicketTimeline } from "./ticket-timeline";
import { useCopyTicketLink } from "./use-copy-ticket-link";
import { useTicketDetailData } from "./use-ticket-detail-data";
import { useTicketFieldActions } from "./use-ticket-field-actions";
import { useTicketLifecycleActions } from "./use-ticket-lifecycle-actions";

export { TicketDetailLoading } from "./ticket-detail-loading";

export function TicketDetailWorkspace({
  ticketId,
  kind,
}: {
  ticketId: string;
  kind: "customer" | "support";
}) {
  const t = useTranslations("tickets");
  const tAnalysis = useTranslations("tickets.analysis");
  const locale = useLocale();
  const {
    userId,
    writesAllowed,
    currentUser,
    detailQuery,
    detail,
    messagesQuery,
    messages,
    timeline,
    assignableAgentsQuery,
    refresh,
  } = useTicketDetailData({ ticketId });

  const [replyRequiredStatus, setReplyRequiredStatus] = useState<
    "waiting_customer" | "resolved" | null
  >(null);
  const [replySuggestionRequest, setReplySuggestionRequest] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const replySuggestionRequestId = useRef(0);
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  const [demoActionTarget, setDemoActionTarget] =
    useState<TicketDemoAction | null>(null);
  const { copyLinkStatus, copyLink } = useCopyTicketLink();
  const demoActionMessage = t("demoActionUnavailable");

  const onDemoActionBlocked = useCallback((target: TicketDemoAction) => {
    setDemoActionTarget(target);
  }, []);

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

  const lifecycle = useTicketLifecycleActions({
    ticketId,
    userId,
    writesAllowed,
    onDemoActionBlocked,
    onTicketClosed: () => setCloseDialogOpen(false),
    onAnalysisRefetch: () => detailQuery.refetch(),
  });

  const access = ticketDetailAccess(detail, userId);
  const fieldActions = useTicketFieldActions({
    ticketId,
    userId,
    staffData: access.staffData,
    staffAnalysis: access.staffAnalysis,
    assignableAgents: assignableAgentsQuery.data,
    writesAllowed,
    onDemoActionBlocked,
  });

  const protectedReadFailure =
    (detailQuery.isError && isProtectedDetailReadError(detailQuery.error)) ||
    (messagesQuery.isError && isProtectedDetailReadError(messagesQuery.error));
  const detailBlocked =
    detailQuery.isError &&
    (!detail || isProtectedDetailReadError(detailQuery.error));

  if (currentUser.isError || detailBlocked || protectedReadFailure) {
    const retryInitialLoad =
      !detail &&
      !isProtectedDetailReadError(detailQuery.error) &&
      !protectedReadFailure;
    return (
      <TicketDetailError
        error={
          currentUser.isError
            ? (currentUser.error ?? null)
            : (detailQuery.error ?? null)
        }
        isRetrying={
          retryInitialLoad
            ? currentUser.isFetching || detailQuery.isFetching
            : false
        }
        kind={kind}
        onRetry={
          retryInitialLoad
            ? () => {
                void currentUser.refetch();
                void detailQuery.refetch();
              }
            : undefined
        }
      />
    );
  }

  if (!detail || currentUser.isPending || detailQuery.isPending) {
    return <TicketDetailLoading />;
  }

  const detailRefreshFailed = isTransientDetailReadError(
    detailQuery.error,
    Boolean(detail),
  );
  const messagesRefreshFailed =
    Boolean(messages.length) &&
    messagesQuery.isError &&
    !isProtectedDetailReadError(messagesQuery.error);
  const refreshError = detailRefreshFailed
    ? detailRefreshErrorMessage(t, detailQuery.error)
    : messagesRefreshFailed
      ? messagesRefreshErrorMessage(t, messagesQuery.error)
      : null;

  const ticket = detail.ticket;
  const customerView = access.customerView;
  const statusChoices = ticketStatusChoices(ticket.status);
  const onStatusChange = (nextStatus: TicketStatus) => {
    setDemoActionTarget(null);
    if (nextStatus === "waiting_customer" || nextStatus === "resolved") {
      setReplyRequiredStatus(nextStatus);
    } else if (
      nextStatus === "in_progress" &&
      ticket.status !== "in_progress"
    ) {
      setReplyRequiredStatus(null);
      lifecycle.reopenTicket();
    }
  };

  const header = (
    <TicketDetailHeader
      copyLinkStatus={copyLinkStatus}
      detail={detail}
      locale={locale}
      onCopyLink={() => void copyLink()}
      onOpenCloseDialog={() => {
        setDemoActionTarget(null);
        setCloseDialogOpen(true);
      }}
    />
  );
  const properties = (
    <TicketDetailProperties
      access={access}
      assignableAgents={assignableAgentsQuery.data}
      assignableAgentsError={assignableAgentsQuery.isError}
      assignableAgentsPending={assignableAgentsQuery.isPending}
      detail={detail}
      fieldActions={fieldActions}
      locale={locale}
      onStatusChange={onStatusChange}
      statusChoices={statusChoices}
      statusError={lifecycle.statusMutation.error}
      statusSaving={lifecycle.statusMutation.isPending}
      demoActionTarget={demoActionTarget}
      demoActionMessage={demoActionMessage}
    />
  );

  const staffProperties = (
    <TicketInformationPanel
      customerView={false}
      status={ticket.status}
      writesAllowed={writesAllowed}
      analysis={
        <TicketAnalysisPanel
          analysis={access.staffAnalysis}
          canResubmitAnalysis={access.canResubmitAnalysis}
          isResubmitting={lifecycle.resubmitAnalysisMutation.isPending}
          onInsertSuggestion={requestReplySuggestion}
          onRetryAnalysis={lifecycle.retryAnalysis}
          retryError={
            lifecycle.resubmitAnalysisMutation.error
              ? analysisRetryErrorMessage(
                  t,
                  tAnalysis,
                  lifecycle.resubmitAnalysisMutation.error,
                )
              : null
          }
          demoActionMessage={
            demoActionTarget === "analysis" ? demoActionMessage : null
          }
          status={ticket.status}
        />
      }
      properties={properties}
    />
  );
  const conversation = (customerView: boolean) => (
    <TicketTimeline
      customerView={customerView}
      detailRefreshing={detailQuery.isFetching}
      hasNextPage={Boolean(messagesQuery.hasNextPage)}
      isFetchingNextPage={messagesQuery.isFetchingNextPage}
      locale={locale}
      messages={messages}
      messagesFetched={Boolean(messagesQuery.isFetched && messagesQuery.data)}
      messagesFetchedEmpty={messagesQuery.isFetched && !messagesQuery.data}
      messagesPending={messagesQuery.isPending && !messagesQuery.isFetched}
      messagesRefreshing={messagesQuery.isFetching}
      onLoadOlder={() => void messagesQuery.fetchNextPage()}
      onRefresh={() => void refresh()}
      refreshError={refreshError}
      timeline={timeline}
    >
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
    </TicketTimeline>
  );

  if (customerView) {
    return (
      <main className="mx-auto w-full max-w-none flex-1 px-6 pt-7 pb-16 max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-[52px]">
        <div className="mx-auto w-full max-w-[940px]">
          {header}
          <div className="ticket-detail-layout ticket-detail-layout--portal grid w-full grid-cols-[minmax(0,1fr)_264px] items-start gap-5 [@media(max-width:1024px)]:grid-cols-1">
            <div>
              {ticket.status === "resolved" ? (
                <div
                  className={cn(
                    ticketNoticeClass,
                    ticketAccentNoticeClass,
                    "ticket-resolved-reply-notice mb-3",
                  )}
                >
                  <CheckCircle2 aria-hidden="true" size={15} />
                  <p>{t("resolvedReplyNotice")}</p>
                </div>
              ) : null}
              {conversation(true)}
            </div>
            <TicketInformationPanel
              customerView
              status={ticket.status}
              writesAllowed={writesAllowed}
              properties={properties}
            />
          </div>
        </div>
        <CloseTicketDialog
          errorMessage={
            lifecycle.closeMutation.error
              ? actionErrorMessage(t, lifecycle.closeMutation.error)
              : null
          }
          demoActionMessage={
            demoActionTarget === "closure" ? demoActionMessage : null
          }
          isPending={lifecycle.closeMutation.isPending}
          onConfirm={lifecycle.closeTicket}
          onDismiss={() => setCloseDialogOpen(false)}
          open={closeDialogOpen}
        />
      </main>
    );
  }

  return (
    <main className="ticket-detail-main mx-auto w-full max-w-[1480px] flex-1 px-7 pt-6 pb-12 [@media(min-width:821px)_and_(max-width:1240px)]:px-[22px] [@media(min-width:821px)_and_(max-width:1240px)]:pt-5 [@media(min-width:821px)_and_(max-width:1240px)]:pb-11 [@media(max-width:820px)]:px-4 [@media(max-width:820px)]:pt-[18px] [@media(max-width:820px)]:pb-10">
      <div className="ticket-detail-layout ticket-detail-layout--support mx-auto grid w-full grid-cols-[minmax(0,1fr)_368px] items-start gap-5 [@media(min-width:1121px)_and_(max-width:1240px)]:grid-cols-[minmax(0,1fr)_340px] [@media(max-width:1240px)]:gap-4 [@media(max-width:1120px)]:grid-cols-1">
        <div>
          {header}
          {conversation(false)}
        </div>
        {staffProperties}
      </div>
    </main>
  );
}
