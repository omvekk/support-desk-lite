"use client";

import type { knowledgeArticleIndexingSchema } from "@repo/contracts";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  LoaderCircle,
  Pencil,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { MarkdownPreview } from "@/features/knowledge/components/markdown-preview";
import {
  isKnowledgeArticleManagement,
  isKnowledgeArticleReading,
} from "@/features/knowledge/knowledge-article-guards";
import { formatKnowledgeDateTime } from "@/features/knowledge/knowledge-format";
import { knowledgePageMainClass as pageMainClass } from "@/features/knowledge/knowledge-page-classes";
import {
  knowledgeArticleDetailQueryOptions,
  knowledgeCategoryListQueryOptions,
} from "@/features/knowledge/queries";

type KnowledgeArticleIndexing = z.infer<typeof knowledgeArticleIndexingSchema>;

function indexBadgeClass(status: KnowledgeArticleIndexing["status"]) {
  switch (status) {
    case "failed":
      return "border-danger-line bg-danger-soft text-danger";
    case "pending":
      return "border-warning-line bg-warning-soft text-warning";
    case "processing":
      return "border-accent-line bg-accent text-accent-foreground";
    case "available":
      return "border-success-line bg-success-soft text-success";
    default:
      return "border-border bg-secondary text-muted-foreground";
  }
}

function IndexBadgeIcon({
  status,
}: {
  status: KnowledgeArticleIndexing["status"];
}) {
  if (status === "available") {
    return <CheckCircle2 aria-hidden size={12} />;
  }
  if (status === "failed") {
    return <AlertTriangle aria-hidden size={12} />;
  }
  if (status === "processing") {
    return <LoaderCircle aria-hidden className="animate-spin" size={12} />;
  }
  return <Clock aria-hidden size={12} />;
}

export function KnowledgeArticleReadWorkspace({
  articleId,
}: {
  articleId: string;
}) {
  const t = useTranslations("knowledgeArticle");
  const tEditor = useTranslations("knowledgeEditor");
  const tList = useTranslations("knowledgeArticles");
  const currentUser = useQuery(currentUserQueryOptions());
  const accountId = currentUser.data?.id ?? "";
  const isAdmin = currentUser.data?.role === "admin";
  const categories = useQuery({
    ...knowledgeCategoryListQueryOptions(accountId),
    enabled: Boolean(accountId),
  });
  const article = useQuery(
    knowledgeArticleDetailQueryOptions(
      articleId,
      isAdmin ? "management" : "reading",
    ),
  );

  if (currentUser.isPending || categories.isPending || article.isPending) {
    return (
      <main
        className={`${pageMainClass} flex min-h-[200px] items-center gap-2.5 text-muted-foreground`}
        role="status"
      >
        <LoaderCircle aria-hidden className="animate-spin" size={28} />
        {t("loading")}
      </main>
    );
  }

  const user = currentUser.data;
  if (!user || (user.role !== "admin" && user.role !== "agent")) {
    return (
      <main className={pageMainClass}>
        <div className="grid justify-items-center gap-2 rounded-[14px] border border-border bg-card px-5 py-7 text-center">
          <h1 className="m-0 text-[15px] font-semibold">
            {t("forbiddenTitle")}
          </h1>
          <p className="m-0 max-w-[48ch] text-[13.5px] leading-[1.55] text-muted-foreground">
            {t("forbiddenBody")}
          </p>
        </div>
      </main>
    );
  }

  let published: {
    title: string;
    body: string;
    categoryId: string;
    visibility: "public" | "internal";
  } | null = null;
  let indexing: KnowledgeArticleIndexing | null = null;
  let updatedAt = "";
  let draftState: "draft" | "archived" | null = null;

  if (article.data && isKnowledgeArticleReading(article.data)) {
    published = article.data.published;
    updatedAt = article.data.updatedAt;
  } else if (article.data && isKnowledgeArticleManagement(article.data)) {
    published = article.data.published;
    indexing = article.data.indexing;
    updatedAt = article.data.updatedAt;
    if (!published) {
      published = {
        title: article.data.draft.title,
        body: article.data.draft.body,
        categoryId: article.data.draft.categoryId,
        visibility: article.data.draft.visibility,
      };
    }
    if (article.data.publicationState === "archived") {
      draftState = "archived";
    } else if (!published) {
      draftState = "draft";
    }
  }

  if (article.isError || !article.data || !published) {
    return (
      <main className={pageMainClass}>
        <div className="grid justify-items-center gap-2 rounded-[14px] border border-border bg-card px-5 py-7 text-center">
          <h1 className="m-0 text-[15px] font-semibold">
            {t("notReadableTitle")}
          </h1>
          <p className="m-0 max-w-[48ch] text-[13.5px] leading-[1.55] text-muted-foreground">
            {t("notReadableBody")}
          </p>
          <Link
            className="inline-flex h-7 items-center justify-center rounded-[7px] border border-border bg-card px-2.5 text-[0.8rem] font-medium text-foreground transition-colors hover:bg-secondary"
            href="/desk/knowledge/articles"
          >
            {t("backToList")}
          </Link>
        </div>
      </main>
    );
  }

  const categoryName =
    categories.data?.items.find((item) => item.id === published.categoryId)
      ?.name ?? published.categoryId;

  const updatedLabel = formatKnowledgeDateTime(updatedAt);

  return (
    <main className={pageMainClass}>
      <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
        <Link
          className="inline-flex h-7 items-center gap-1 rounded-[7px] px-2.5 text-[0.8rem] font-medium text-[var(--ink-2)] transition-colors hover:bg-secondary hover:text-foreground"
          href="/desk/knowledge/articles"
        >
          <ArrowLeft aria-hidden size={16} />
          {t("backToList")}
        </Link>
        <span aria-hidden className="flex-1" />
        {isAdmin ? (
          <Link
            className="inline-flex h-9 items-center gap-1.5 rounded-[7px] bg-foreground px-3 text-[13px] font-semibold text-primary-foreground transition-colors hover:bg-foreground/85"
            href={`/desk/knowledge/articles/${articleId}/edit`}
          >
            <Pencil aria-hidden size={14} />
            {t("editArticle")}
          </Link>
        ) : null}
      </div>
      <article className="w-full max-w-[780px] rounded-[14px] border border-border bg-card px-8 py-7 shadow-1 max-[640px]:px-[18px] max-[640px]:py-5">
        <header className="mb-[18px] grid gap-2.5 border-b border-[var(--line-soft)] pb-4">
          <h1 className="m-0 text-2xl font-bold leading-[1.35] break-words">
            {published.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
            <Badge className="h-5 rounded-[5px] border-0 bg-accent px-1.5 py-0 text-[11.5px] font-semibold tracking-[0.02em] whitespace-nowrap text-accent-foreground">
              {categoryName}
            </Badge>
            {draftState ? (
              <Badge className="h-5 rounded-[5px] border-0 bg-warning-soft px-1.5 py-0 text-[11.5px] font-semibold tracking-[0.02em] whitespace-nowrap text-warning">
                {tList(`state.${draftState}`)}
              </Badge>
            ) : null}
            <span className="text-[13px]">
              {t(`visibilityList.${published.visibility}`)}
            </span>
            <span className="font-mono tabular-nums">{articleId}</span>
            <span className="whitespace-nowrap">
              {t("updatedAt", { at: updatedLabel })}
            </span>
          </div>
          {isAdmin && indexing ? (
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
              <Sparkles aria-hidden size={14} />
              <span>{t("indexingLineTitle")}</span>
              <Badge
                className={`h-6 gap-1.5 rounded-full px-2 py-0 text-xs font-semibold whitespace-nowrap ${indexBadgeClass(indexing.status)}`}
              >
                <IndexBadgeIcon status={indexing.status} />
                {tEditor(`indexing.badge.${indexing.status}`)}
              </Badge>
              <span>{t("indexingLineHint")}</span>
            </div>
          ) : null}
        </header>
        <MarkdownPreview
          body={published.body}
          emptyLabel={t("emptyBody")}
          variant="article"
        />
      </article>
    </main>
  );
}
