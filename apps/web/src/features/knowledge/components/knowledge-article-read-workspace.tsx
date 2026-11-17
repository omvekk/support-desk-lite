"use client";

import { useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { MarkdownPreview } from "@/features/knowledge/components/markdown-preview";
import { isKnowledgeArticleReading } from "@/features/knowledge/knowledge-article-guards";
import {
  knowledgeArticleDetailQueryOptions,
  knowledgeCategoryListQueryOptions,
} from "@/features/knowledge/queries";
import "./knowledge-articles.css";

export function KnowledgeArticleReadWorkspace({
  articleId,
}: {
  articleId: string;
}) {
  const t = useTranslations("knowledgeArticle");
  const currentUser = useQuery(currentUserQueryOptions());
  const accountId = currentUser.data?.id ?? "";
  const categories = useQuery({
    ...knowledgeCategoryListQueryOptions(accountId),
    enabled: Boolean(accountId),
  });
  const article = useQuery(
    knowledgeArticleDetailQueryOptions(articleId, "reading"),
  );

  if (currentUser.isPending || categories.isPending || article.isPending) {
    return (
      <main className="knowledge-articles-loading" role="status">
        <LoaderCircle className="request-spinner" size={28} />
        {t("loading")}
      </main>
    );
  }

  const user = currentUser.data;
  if (!user || (user.role !== "admin" && user.role !== "agent")) {
    return (
      <main className="knowledge-articles-page">
        <Card className="knowledge-articles-forbidden">
          <h1>{t("forbiddenTitle")}</h1>
          <p>{t("forbiddenBody")}</p>
        </Card>
      </main>
    );
  }

  if (
    article.isError ||
    !article.data ||
    !isKnowledgeArticleReading(article.data)
  ) {
    return (
      <main className="knowledge-articles-page">
        <Card className="knowledge-articles-forbidden">
          <h1>{t("notReadableTitle")}</h1>
          <p>{t("notReadableBody")}</p>
          <Link
            className="workspace-primary-link"
            href="/desk/knowledge/articles"
          >
            {t("backToList")}
          </Link>
        </Card>
      </main>
    );
  }

  const publishedContent = article.data.published;

  const categoryName =
    categories.data?.items.find(
      (item) => item.id === publishedContent.categoryId,
    )?.name ?? publishedContent.categoryId;

  return (
    <main className="knowledge-articles-page">
      <header className="knowledge-articles-page__head">
        <div>
          <h1>{publishedContent.title}</h1>
          <p className="knowledge-articles-row__meta">
            {categoryName} · {t(`visibility.${publishedContent.visibility}`)}
          </p>
        </div>
        <Link
          className="workspace-primary-link"
          href="/desk/knowledge/articles"
        >
          {t("backToList")}
        </Link>
      </header>
      <Card className="knowledge-editor-panel">
        <MarkdownPreview
          body={publishedContent.body}
          emptyLabel={t("emptyBody")}
        />
      </Card>
    </main>
  );
}
