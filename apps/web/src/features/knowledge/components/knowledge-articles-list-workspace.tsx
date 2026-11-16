"use client";

import { useQuery } from "@tanstack/react-query";
import { FilePlus, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { knowledgeArticleListQueryOptions } from "@/features/knowledge/queries";
import "./knowledge-articles.css";

export function KnowledgeArticlesListWorkspace() {
  const t = useTranslations("knowledgeArticles");
  const currentUser = useQuery(currentUserQueryOptions());
  const isAdmin = currentUser.data?.role === "admin";
  const articles = useQuery({
    ...knowledgeArticleListQueryOptions(),
    enabled: isAdmin,
  });

  if (currentUser.isPending || (isAdmin && articles.isPending)) {
    return (
      <main className="knowledge-articles-loading" role="status">
        <LoaderCircle className="request-spinner" size={28} />
        {t("loading")}
      </main>
    );
  }

  const user = currentUser.data;
  if (user?.role !== "admin") {
    return (
      <main className="knowledge-articles-page">
        <Card className="knowledge-articles-forbidden">
          <h1>{t("forbiddenTitle")}</h1>
          <p>{t("forbiddenBody")}</p>
        </Card>
      </main>
    );
  }

  return (
    <main className="knowledge-articles-page">
      <header className="knowledge-articles-page__head">
        <div>
          <h1>{t("title")}</h1>
          <p>{t("intro")}</p>
        </div>
        {user.businessWritesAllowed ? (
          <Link
            className="workspace-primary-link"
            href="/desk/knowledge/articles/new"
          >
            <FilePlus aria-hidden size={16} />
            {t("newArticle")}
          </Link>
        ) : null}
      </header>
      <Card className="knowledge-articles-panel">
        {articles.isError ? (
          <p
            className="knowledge-articles-alert knowledge-articles-alert--error"
            role="alert"
          >
            {t("loadError")}
          </p>
        ) : null}
        {articles.data?.items.length === 0 ? (
          <p>{t("empty")}</p>
        ) : (
          <ul className="knowledge-articles-list">
            {articles.data?.items.map((item) => (
              <li key={item.id} className="knowledge-articles-row">
                <Link
                  className="knowledge-articles-row__title"
                  href={`/desk/knowledge/articles/${item.id}/edit`}
                >
                  {item.title}
                </Link>
                <span className="knowledge-articles-row__meta">
                  {t(`state.${item.publicationState}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </main>
  );
}
