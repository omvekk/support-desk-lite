"use client";

import type { EmbeddingRebuildSummary } from "@repo/contracts";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function badgeClass(tone: "muted" | "accent" | "success" | "danger") {
  if (tone === "accent")
    return "border-accent-line bg-accent-soft text-accent-foreground";
  if (tone === "success")
    return "border-success-line bg-success-soft text-success";
  if (tone === "danger") return "border-danger-line bg-danger-soft text-danger";
  return "border-closed-line bg-closed-soft text-closed";
}

export function EmbeddingRebuildPanel({
  summary,
  isPending,
  isError,
  onRetry,
}: {
  summary: EmbeddingRebuildSummary | undefined;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations("aiVectorSettings");

  let status: "loading" | "error" | EmbeddingRebuildSummary["status"] =
    summary?.status ?? "loading";
  if (isPending) status = "loading";
  if (isError) status = "error";

  const visual = (() => {
    switch (status) {
      case "loading":
        return {
          tone: "muted" as const,
          badge: t("indexLoadingBadge"),
          icon: <LoaderCircle aria-hidden className="animate-spin" size={11} />,
          summary: t("indexLoadingSummary"),
          note: null,
          progress: null,
          link: false,
        };
      case "error":
        return {
          tone: "muted" as const,
          badge: t("indexUnknownBadge"),
          icon: null,
          summary: t("indexUnavailable"),
          note: null,
          progress: null,
          link: false,
        };
      case "not_configured":
        return {
          tone: "muted" as const,
          badge: t("indexNotSetBadge"),
          icon: null,
          summary: t("indexNotSetSummary"),
          note: t("indexNoteNoDefault"),
          progress: null,
          link: false,
        };
      case "empty":
        return {
          tone: "muted" as const,
          badge: t("indexEmptyBadge"),
          icon: null,
          summary: t("indexEmptySummary"),
          note: t("indexNote"),
          progress: null,
          link: true,
        };
      case "rebuilding":
        return {
          tone: "accent" as const,
          badge: t("indexRebuildingBadge"),
          icon: <LoaderCircle aria-hidden className="animate-spin" size={11} />,
          summary: t("indexRebuildingSummary", {
            n: summary?.totalArticles ?? 0,
          }),
          note: t("indexNote"),
          progress:
            (summary?.totalArticles ?? 0) > 0
              ? t("indexProgress", {
                  done: summary?.completedArticles ?? 0,
                  total: summary?.totalArticles ?? 0,
                  failed: summary?.failedArticles ?? 0,
                })
              : null,
          link: true,
        };
      case "completed_with_failures":
        return {
          tone: "danger" as const,
          badge: t("indexFailedBadge", {
            n: summary?.failedArticles ?? 0,
          }),
          icon: <AlertTriangle aria-hidden size={11} />,
          summary: t("indexFailedSummary", {
            done: summary?.completedArticles ?? 0,
            total: summary?.totalArticles ?? 0,
            failed: summary?.failedArticles ?? 0,
          }),
          note: t("indexNote"),
          progress:
            (summary?.totalArticles ?? 0) > 0
              ? t("indexProgress", {
                  done: summary?.completedArticles ?? 0,
                  total: summary?.totalArticles ?? 0,
                  failed: summary?.failedArticles ?? 0,
                })
              : null,
          link: true,
        };
      case "completed":
        return {
          tone: "success" as const,
          badge: t("indexSearchableBadge"),
          icon: <CheckCircle2 aria-hidden size={11} />,
          summary: t("indexCompletedSummary", {
            n: summary?.totalArticles ?? 0,
          }),
          note: t("indexNote"),
          progress: null,
          link: true,
        };
    }
  })();

  return (
    <section
      aria-labelledby="ai-index-heading"
      className="overflow-hidden rounded-[14px] border border-border bg-card shadow-1"
      data-status={status}
      data-testid="ai-rebuild-summary"
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-[var(--line-soft)] px-4 py-[13px]">
        <h2
          className="m-0 text-[13.5px] font-semibold text-foreground"
          id="ai-index-heading"
        >
          {t("indexHeading")}
        </h2>
        <span className="flex-1" />
        <Badge
          className={`h-6 gap-1.5 whitespace-nowrap rounded-full px-2 py-0 text-[11.5px] font-semibold [&>svg]:size-[11px]! ${badgeClass(visual.tone)}`}
        >
          {visual.icon}
          {visual.badge}
        </Badge>
      </header>
      <div className="grid gap-3 px-4 py-3.5">
        <p className="m-0 text-[12.5px] leading-[1.55] text-muted-foreground">
          {visual.summary}
        </p>
        {visual.progress ? (
          <p className="m-0 font-mono text-[12px] tabular-nums text-[var(--ink-2)]">
            {visual.progress}
          </p>
        ) : null}
        {isError ? (
          <Button
            className="h-7 w-fit text-[12.5px]! font-semibold!"
            onClick={onRetry}
            size="sm"
            type="button"
            variant="outline"
          >
            <RefreshCw aria-hidden size={13} />
            {t("indexRetry")}
          </Button>
        ) : null}
        {visual.link ? (
          <Link
            className="inline-flex h-7 w-fit items-center gap-1 rounded-[6px] text-[12.5px] font-semibold text-accent-foreground no-underline transition-colors hover:text-primary-hover"
            href="/desk/knowledge/articles"
          >
            {t("indexLink")}
            <ArrowRight aria-hidden size={13} />
          </Link>
        ) : null}
        {visual.note ? (
          <p className="m-0 text-[12.5px] leading-[1.55] text-muted-foreground">
            {visual.note}
          </p>
        ) : null}
      </div>
    </section>
  );
}

export function ProtocolPanel() {
  const t = useTranslations("aiVectorSettings");
  const tCommon = useTranslations("aiAssistant");
  return (
    <section
      aria-labelledby="ai-protocol-heading"
      className="overflow-hidden rounded-[14px] border border-border bg-card shadow-1"
    >
      <header className="border-b border-[var(--line-soft)] px-4 py-[13px]">
        <h2
          className="m-0 text-[13.5px] font-semibold text-foreground"
          id="ai-protocol-heading"
        >
          {t("protocolHeading")}
        </h2>
      </header>
      <div className="grid gap-2.5 px-4 py-3.5 text-[12.5px] leading-[1.55]">
        <div className="flex items-start justify-between gap-3">
          <span className="text-muted-foreground">{t("protocolRequest")}</span>
          <span className="text-right font-mono text-[11.5px] text-[var(--ink-2)]">
            POST /embeddings
          </span>
        </div>
        <div className="flex items-start justify-between gap-3">
          <span className="text-muted-foreground">
            {t("protocolDimensions")}
          </span>
          <span className="font-mono text-[11.5px] text-[var(--ink-2)]">
            1024
          </span>
        </div>
        <div className="flex items-start justify-between gap-3">
          <span className="text-muted-foreground">{t("protocolScope")}</span>
          <span className="text-right text-[var(--ink-2)]">
            {tCommon("documentAndQuery")}
          </span>
        </div>
        <div className="flex items-start justify-between gap-3">
          <span className="text-muted-foreground">
            {t("protocolIndexScope")}
          </span>
          <span className="text-right text-[var(--ink-2)]">
            {t("protocolPublishedPublic")}
          </span>
        </div>
        <p className="m-0 border-t border-[var(--line-soft)] pt-2.5 text-muted-foreground">
          {t("protocolExplanation")}
        </p>
      </div>
    </section>
  );
}

export function IndexAside({
  summary,
  isPending,
  isError,
  onRetry,
}: {
  summary: EmbeddingRebuildSummary | undefined;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  return (
    <aside className="grid gap-3.5">
      <EmbeddingRebuildPanel
        isError={isError}
        isPending={isPending}
        onRetry={onRetry}
        summary={summary}
      />
      <ProtocolPanel />
    </aside>
  );
}
