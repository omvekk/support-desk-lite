"use client";

import type { TicketDetail, TicketStatus } from "@repo/contracts";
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

type StaffDetail = Extract<TicketDetail, { viewerRole: "agent" | "admin" }>;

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
  const tTickets = useTranslations("tickets");
  const locale = useLocale();
  const state = analysis?.status ?? "unavailable";
  const suggestedReply = analysis?.suggestedReply;

  return (
    <section
      aria-labelledby="ticket-analysis-title"
      className="ticket-card ticket-analysis-card"
    >
      <header className="ticket-card__head ticket-analysis-head">
        <span aria-hidden="true" className="ticket-analysis-mark">
          <Sparkles size={14} />
        </span>
        <h2 id="ticket-analysis-title">{t("title")}</h2>
        <span
          aria-live="polite"
          className={`ticket-analysis-status ticket-analysis-status--${state}`}
          role="status"
        >
          <span aria-hidden="true" className="ticket-analysis-dot" />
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
        <div className="ticket-analysis-body">
          <p className="ticket-analysis-note">{t("unavailable")}</p>
        </div>
      ) : state === "pending" ? (
        <div className="ticket-analysis-body">
          <div className="ticket-analysis-message">
            <Clock3 aria-hidden="true" size={16} />
            <strong>{t("pendingTitle")}</strong>
          </div>
          <p className="ticket-analysis-note">{t("pendingDescription")}</p>
          <div aria-hidden="true" className="ticket-analysis-skeletons">
            <span className="ticket-analysis-skeleton" />
            <span className="ticket-analysis-skeleton" />
          </div>
        </div>
      ) : state === "processing" ? (
        <div className="ticket-analysis-body">
          <div className="ticket-analysis-message">
            <Clock3
              aria-hidden="true"
              className="ticket-analysis-spinner"
              size={16}
            />
            <strong>{t("processingTitle")}</strong>
          </div>
          <ul className="ticket-analysis-steps">
            <li>{t("readInput")}</li>
            <li>{t("analyzeFields")}</li>
            <li>{t("prepareReply")}</li>
          </ul>
          <p className="ticket-analysis-note">{t("processingDescription")}</p>
        </div>
      ) : state === "failed" ? (
        <div className="ticket-analysis-body">
          <div className="ticket-analysis-error" role="status">
            <strong>
              <AlertTriangle aria-hidden="true" size={15} />
              {t("failedTitle")}
            </strong>
            <p>
              {t("failedDescription", {
                reason: t(
                  `failure.${analysis?.failureReason ?? "provider_unavailable"}`,
                ),
              })}
            </p>
            {canResubmitAnalysis ? (
              <div className="ticket-analysis-error__actions">
                <Button
                  className="ticket-button ticket-button--quiet"
                  data-testid="retry-analysis"
                  disabled={isResubmitting}
                  onClick={onRetryAnalysis}
                  type="button"
                >
                  <RefreshCw
                    aria-hidden="true"
                    className={
                      isResubmitting ? "ticket-analysis-spinner" : undefined
                    }
                    size={14}
                  />
                  {t(isResubmitting ? "retrySubmitting" : "retryAnalysis")}
                </Button>
              </div>
            ) : null}
          </div>
          <p className="ticket-analysis-note">{t("failedFootnote")}</p>
          {status === "closed" ? (
            <p className="ticket-analysis-note">{t("closedNotice")}</p>
          ) : !writesAllowed ? (
            <p className="ticket-analysis-note">{t("readOnlyNotice")}</p>
          ) : null}
          {retryError ? (
            <p className="ticket-analysis-note" role="alert">
              {retryError}
            </p>
          ) : null}
        </div>
      ) : !analysis?.category ||
        !analysis.priority ||
        !analysis.summary ||
        !analysis.suggestedReply ? (
        <div className="ticket-analysis-body">
          <div className="ticket-analysis-error" role="status">
            <strong>
              <AlertTriangle aria-hidden="true" size={15} />
              {t("failedTitle")}
            </strong>
            <p>{t("invalidResult")}</p>
          </div>
        </div>
      ) : (
        <div className="ticket-analysis-body">
          <div className="ticket-analysis-group">
            <p className="ticket-analysis-label">
              <Tag aria-hidden="true" size={12} />
              {t("suggestedFields")}
            </p>
            <p className="ticket-analysis-sync-note">{t("fieldSyncNote")}</p>
            <div className="ticket-analysis-suggestion">
              <strong>
                {t("categoryValue", {
                  value: tTickets(`category.${analysis.category}`),
                })}
              </strong>
            </div>
            <div className="ticket-analysis-suggestion">
              <strong>
                {t("priorityValue", {
                  value: tTickets(`priority.${analysis.priority}`),
                })}
              </strong>
            </div>
          </div>

          <div className="ticket-analysis-group">
            <p className="ticket-analysis-label">
              <BookOpen aria-hidden="true" size={12} />
              {t("summary")}
            </p>
            <p className="ticket-analysis-generated">{analysis.summary}</p>
          </div>

          <div className="ticket-analysis-group">
            <p className="ticket-analysis-label">
              <MessageSquare aria-hidden="true" size={12} />
              {t("suggestedReply")}
            </p>
            <div className="ticket-analysis-reply">
              <p className="ticket-analysis-generated">
                {analysis.suggestedReply}
              </p>
              <div className="ticket-analysis-reply-footer">
                {writesAllowed &&
                status !== "closed" &&
                typeof suggestedReply === "string" ? (
                  <Button
                    className="ticket-button ticket-button--quiet"
                    onClick={() => onInsertSuggestion(suggestedReply)}
                    type="button"
                  >
                    <CornerDownRight aria-hidden="true" size={14} />
                    {t("insertReply")}
                  </Button>
                ) : null}
                <span className="ticket-analysis-tag">
                  {t("neverAutoSend")}
                </span>
                {!writesAllowed ? (
                  <span className="ticket-status-hint">
                    {t("readOnlyNotice")}
                  </span>
                ) : status === "closed" ? (
                  <span className="ticket-status-hint">
                    {t("closedNotice")}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <p className="ticket-analysis-note">{t("sourceNote")}</p>
        </div>
      )}

      {state === "completed" ? (
        <footer className="ticket-analysis-footer">
          {status === "closed"
            ? t("closedReviewOnly")
            : writesAllowed
              ? t("reviewBeforeSend")
              : t("readOnlyNoSend")}
        </footer>
      ) : null}
    </section>
  );
}
