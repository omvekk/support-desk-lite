"use client";

import type {
  TicketAnalysisStatus,
  TicketDetail,
  TicketStatus,
} from "@repo/contracts";
import { cn } from "cn";
import {
  AlertTriangle,
  BookOpen,
  Clock3,
  CornerDownRight,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Tag,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { LocalDate } from "@/components/local-date";
import { Button } from "@/components/ui/button";
import { ticketButtonQuietClass } from "../ticket-button-classes";
import { ticketCardClass, ticketCardHeadClass } from "../ticket-card-classes";

type StaffDetail = Extract<TicketDetail, { viewerRole: "agent" | "admin" }>;

/** Explicit dot tone map; the previous CSS used `ticket-analysis-status--${state}`. */
const statusDotTone: Record<TicketAnalysisStatus | "unavailable", string> = {
  unavailable: "bg-success",
  pending: "bg-warning",
  processing: "bg-warning",
  completed: "bg-success",
  failed: "bg-danger",
};

const labelClass =
  "ticket-analysis-label flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-muted-foreground [&_svg]:flex-none";

const noteClass =
  "ticket-analysis-note text-[11.5px] leading-[1.5] text-muted-foreground";

const errorBoxClass =
  "ticket-analysis-error rounded-[8px] border border-form-alert-line bg-analysis-error-bg p-3 [&_p]:mt-[5px] [&_p]:text-[12.5px] [&_p]:leading-[1.55] [&_p]:text-analysis-error-ink [&_p]:[overflow-wrap:anywhere] [&_strong]:flex [&_strong]:items-center [&_strong]:gap-[7px] [&_strong]:text-[13px] [&_strong]:text-danger";

const generatedClass =
  "ticket-analysis-generated min-w-0 text-[13.5px] leading-[1.7] whitespace-pre-wrap text-secondary-foreground [overflow-wrap:anywhere]";

const analysisBodyClass =
  "ticket-analysis-body grid min-w-0 gap-3.5 px-4 py-[15px]";

const analysisGroupClass = "ticket-analysis-group grid min-w-0 gap-1.5";

const retrySpinnerClass =
  "ticket-analysis-spinner animate-[request-spin_1s_linear_infinite] motion-reduce:animate-none";

const skeletonClass =
  "ticket-analysis-skeleton block h-2.5 w-[88%] rounded-[4px] bg-[linear-gradient(90deg,var(--skeleton-base)_25%,var(--skeleton-shine)_37%,var(--skeleton-base)_63%)] bg-[length:400%_100%] first:w-[45%] animate-[analysis-shimmer_1.4s_ease_infinite] motion-reduce:animate-none";

function BasicResults({
  analysis,
}: {
  analysis: NonNullable<StaffDetail["analysis"]>;
}) {
  const t = useTranslations("tickets.analysis");
  const tTickets = useTranslations("tickets");
  if (analysis.basic.status !== "completed") return null;
  return (
    <>
      <div className={analysisGroupClass}>
        <p className={labelClass}>
          <Tag aria-hidden="true" size={12} />
          {t("suggestedFields")}
        </p>
        <p className="ticket-analysis-sync-note text-[11.5px] leading-[1.5] text-muted-foreground">
          {t("fieldSyncNote")}
        </p>
        <div className="ticket-analysis-suggestion min-w-0 rounded-[8px] border border-border bg-secondary px-2.5 py-[9px] [overflow-wrap:anywhere] [&_strong]:text-[13.5px] [&_strong]:font-semibold [&_strong]:text-warning">
          <strong>
            {t("categoryValue", {
              value: tTickets(`category.${analysis.basic.category}`),
            })}
          </strong>
        </div>
        <div className="ticket-analysis-suggestion min-w-0 rounded-[8px] border border-border bg-secondary px-2.5 py-[9px] [overflow-wrap:anywhere] [&_strong]:text-[13.5px] [&_strong]:font-semibold [&_strong]:text-warning">
          <strong>
            {t("priorityValue", {
              value: tTickets(`priority.${analysis.basic.priority}`),
            })}
          </strong>
        </div>
      </div>
      <div className={analysisGroupClass}>
        <p className={labelClass}>
          <BookOpen aria-hidden="true" size={12} />
          {t("summary")}
        </p>
        <p className={generatedClass}>{analysis.basic.summary}</p>
      </div>
    </>
  );
}

export function TicketAnalysisPanel({
  analysis,
  onInsertSuggestion,
  canResubmitAnalysis,
  isResubmitting,
  onRetryAnalysis,
  retryError,
  status,
  writesAllowed,
}: {
  analysis: StaffDetail["analysis"];
  onInsertSuggestion: (suggestion: string) => void;
  canResubmitAnalysis: boolean;
  isResubmitting: boolean;
  onRetryAnalysis: () => void;
  retryError: string | null;
  status: TicketStatus;
  writesAllowed: boolean;
}) {
  const t = useTranslations("tickets.analysis");
  const locale = useLocale();
  const state = analysis?.status ?? "unavailable";
  const readyReply =
    analysis?.reply.status === "ready" ? analysis.reply.suggestedReply : null;
  const basicCompleted = analysis?.basic.status === "completed";
  const basicFailed = analysis?.basic.status === "failed";
  const replyFailed = analysis?.reply.status === "failed";
  const replyInsufficient = analysis?.reply.status === "insufficient_knowledge";
  const showWholeJobFailure = state === "failed" && !basicCompleted;
  const showRetry =
    canResubmitAnalysis && state === "failed" && (basicFailed || replyFailed);

  return (
    <section
      aria-labelledby="ticket-analysis-title"
      className={cn(ticketCardClass, "ticket-analysis-card")}
    >
      <header
        className={cn(
          ticketCardHeadClass,
          "ticket-analysis-head min-w-0 flex-wrap gap-2 px-[14px] [&_h2]:whitespace-nowrap",
        )}
      >
        <span
          aria-hidden="true"
          className="ticket-analysis-mark inline-flex size-[26px] flex-none items-center justify-center rounded-[7px] bg-accent-soft text-accent-foreground"
        >
          <Sparkles size={14} />
        </span>
        <h2 id="ticket-analysis-title">{t("title")}</h2>
        <span
          aria-live="polite"
          className="ticket-analysis-status ml-auto inline-flex min-w-0 items-center gap-[5px] text-[11.5px] whitespace-nowrap text-muted-foreground"
          role="status"
        >
          <span
            aria-hidden="true"
            className={`ticket-analysis-dot size-[5px] flex-none rounded-full ${statusDotTone[state]}`}
          />
          {state === "completed" && analysis?.finishedAt ? (
            <>
              {t("completedAt")}{" "}
              <LocalDate
                date={analysis.finishedAt}
                format="time"
                locale={locale}
              />
            </>
          ) : state === "failed" && analysis?.finishedAt ? (
            <>
              {t("failedAt")}{" "}
              <LocalDate
                date={analysis.finishedAt}
                format="time"
                locale={locale}
              />
            </>
          ) : (
            t(`status.${state}`)
          )}
        </span>
      </header>

      {state === "unavailable" ? (
        <div className={analysisBodyClass}>
          <p className={noteClass}>{t("unavailable")}</p>
        </div>
      ) : state === "pending" ? (
        <div className={analysisBodyClass}>
          <div className="ticket-analysis-message flex items-center gap-2 text-[13px] text-secondary-foreground [&_svg]:flex-none [&_svg]:text-primary">
            <Clock3 aria-hidden="true" size={16} />
            <strong>{t("pendingTitle")}</strong>
          </div>
          <p className={noteClass}>{t("pendingDescription")}</p>
          <div
            aria-hidden="true"
            className="ticket-analysis-skeletons grid gap-[9px]"
          >
            <span className={skeletonClass} />
            <span className={skeletonClass} />
          </div>
        </div>
      ) : state === "processing" ? (
        <div className={analysisBodyClass}>
          <div className="ticket-analysis-message flex items-center gap-2 text-[13px] text-secondary-foreground [&_svg]:flex-none [&_svg]:text-primary">
            <Clock3
              aria-hidden="true"
              className={retrySpinnerClass}
              size={16}
            />
            <strong>{t("processingTitle")}</strong>
          </div>
          <ul className="ticket-analysis-steps m-0 grid list-none gap-1.5 pl-[19px] text-[12.5px] leading-[1.5] text-muted-foreground">
            <li>{t("readInput")}</li>
            <li>{t("analyzeFields")}</li>
            <li>{t("prepareReply")}</li>
          </ul>
          <p className={noteClass}>{t("processingDescription")}</p>
        </div>
      ) : showWholeJobFailure ? (
        <div className={analysisBodyClass}>
          <div className={errorBoxClass} role="status">
            <strong>
              <AlertTriangle aria-hidden="true" size={15} />
              {t("failedTitle")}
            </strong>
            <p>
              {t("failedDescription", {
                reason: t(
                  `failure.${
                    analysis?.basic.status === "failed"
                      ? analysis.basic.failureReason
                      : "provider_unavailable"
                  }`,
                ),
              })}
            </p>
            {showRetry ? (
              <div className="ticket-analysis-error__actions mt-2.5 flex flex-wrap items-center gap-2">
                <Button
                  className={ticketButtonQuietClass}
                  data-testid="retry-analysis"
                  disabled={isResubmitting}
                  onClick={onRetryAnalysis}
                  type="button"
                >
                  <RefreshCw
                    aria-hidden="true"
                    className={isResubmitting ? retrySpinnerClass : undefined}
                    size={14}
                  />
                  {t(isResubmitting ? "retrySubmitting" : "retryAnalysis")}
                </Button>
              </div>
            ) : null}
          </div>
          <p className={noteClass}>{t("failedFootnote")}</p>
          {status === "closed" ? (
            <p className={noteClass}>{t("closedNotice")}</p>
          ) : !writesAllowed ? (
            <p className={noteClass}>{t("readOnlyNotice")}</p>
          ) : null}
          {retryError ? (
            <p className={noteClass} role="alert">
              {retryError}
            </p>
          ) : null}
        </div>
      ) : basicCompleted || state === "completed" || state === "failed" ? (
        <div className={analysisBodyClass}>
          {basicCompleted && analysis ? (
            <BasicResults analysis={analysis} />
          ) : null}

          {replyInsufficient ? (
            <div className={analysisGroupClass} role="status">
              <p className={labelClass}>
                <MessageSquare aria-hidden="true" size={12} />
                {t("suggestedReply")}
              </p>
              <div className={errorBoxClass}>
                <strong>
                  <AlertTriangle aria-hidden="true" size={15} />
                  {t("insufficientKnowledgeTitle")}
                </strong>
                <p>{t("insufficientKnowledgeDescription")}</p>
              </div>
            </div>
          ) : null}

          {replyFailed ? (
            <div className={analysisGroupClass}>
              <p className={labelClass}>
                <MessageSquare aria-hidden="true" size={12} />
                {t("suggestedReply")}
              </p>
              <div className={errorBoxClass} role="status">
                <strong>
                  <AlertTriangle aria-hidden="true" size={15} />
                  {t("replyFailedTitle")}
                </strong>
                <p>
                  {t("failedDescription", {
                    reason: t(
                      `failure.${
                        analysis.reply.status === "failed"
                          ? analysis.reply.failureReason
                          : "provider_unavailable"
                      }`,
                    ),
                  })}
                </p>
                {showRetry ? (
                  <div className="ticket-analysis-error__actions mt-2.5 flex flex-wrap items-center gap-2">
                    <Button
                      className={ticketButtonQuietClass}
                      data-testid="retry-analysis"
                      disabled={isResubmitting}
                      onClick={onRetryAnalysis}
                      type="button"
                    >
                      <RefreshCw
                        aria-hidden="true"
                        className={
                          isResubmitting ? retrySpinnerClass : undefined
                        }
                        size={14}
                      />
                      {t(isResubmitting ? "retrySubmitting" : "retryAnalysis")}
                    </Button>
                  </div>
                ) : null}
              </div>
              <p className={noteClass}>{t("basicRetainedFootnote")}</p>
            </div>
          ) : null}

          {readyReply ? (
            <div className={analysisGroupClass}>
              <p className={labelClass}>
                <MessageSquare aria-hidden="true" size={12} />
                {t("suggestedReply")}
              </p>
              <div className="ticket-analysis-reply min-w-0 rounded-[8px] border border-accent-line bg-surface-analysis-reply px-3 py-[11px]">
                <p className={generatedClass}>{readyReply}</p>
                <div className="ticket-analysis-reply-footer mt-[9px] flex flex-wrap items-center gap-2 border-t border-line-soft pt-2">
                  {writesAllowed && status !== "closed" ? (
                    <Button
                      className={ticketButtonQuietClass}
                      onClick={() => onInsertSuggestion(readyReply)}
                      type="button"
                    >
                      <CornerDownRight aria-hidden="true" size={14} />
                      {t("insertReply")}
                    </Button>
                  ) : null}
                  <span className="ticket-analysis-tag rounded-[5px] border border-border px-[7px] py-1 text-[10.5px] text-muted-foreground">
                    {t("neverAutoSend")}
                  </span>
                  {!writesAllowed ? (
                    <span className="ticket-status-hint mt-[5px] block text-[11.5px] leading-[1.45] text-muted-foreground">
                      {t("readOnlyNotice")}
                    </span>
                  ) : status === "closed" ? (
                    <span className="ticket-status-hint mt-[5px] block text-[11.5px] leading-[1.45] text-muted-foreground">
                      {t("closedNotice")}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          ) : analysis?.reply.status === "processing" ? (
            <div className={analysisGroupClass}>
              <p className={labelClass}>
                <MessageSquare aria-hidden="true" size={12} />
                {t("suggestedReply")}
              </p>
              <p className={noteClass}>{t("replyProcessingDescription")}</p>
            </div>
          ) : null}

          {retryError ? (
            <p className={noteClass} role="alert">
              {retryError}
            </p>
          ) : null}

          <p className={noteClass}>{t("sourceNote")}</p>
        </div>
      ) : (
        <div className={analysisBodyClass}>
          <div className={errorBoxClass} role="status">
            <strong>
              <AlertTriangle aria-hidden="true" size={15} />
              {t("failedTitle")}
            </strong>
            <p>{t("invalidResult")}</p>
          </div>
        </div>
      )}

      {state === "completed" || (state === "failed" && basicCompleted) ? (
        <footer className="ticket-analysis-footer border-t border-line-soft px-4 py-2.5 text-[11.5px] leading-[1.5] text-muted-foreground">
          {status === "closed"
            ? t("closedReviewOnly")
            : writesAllowed
              ? replyInsufficient
                ? t("insufficientKnowledgeFooter")
                : t("reviewBeforeSend")
              : t("readOnlyNoSend")}
        </footer>
      ) : null}
    </section>
  );
}
