"use client";

import { useQuery } from "@tanstack/react-query";
import { FilePlus, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { currentUserQueryOptions } from "@/features/auth/queries";
import {
  knowledgeArticleAdminListQueryOptions,
  knowledgeArticleStaffListQueryOptions,
  knowledgeCategoryListQueryOptions,
} from "@/features/knowledge/queries";
import "./knowledge-articles.css";

export function KnowledgeArticlesListWorkspace() {
  const t = useTranslations("knowledgeArticles");
  const currentUser = useQuery(currentUserQueryOptions());
  const isAdmin = currentUser.data?.role === "admin";
  const isStaff =
    currentUser.data?.role === "admin" || currentUser.data?.role === "agent";
  const categories = useQuery({
    ...knowledgeCategoryListQueryOptions(),
    enabled: isStaff,
  });
  const adminArticles = useQuery({
    ...knowledgeArticleAdminListQueryOptions(),
    enabled: isAdmin,
  });
  const staffArticles = useQuery({
    ...knowledgeArticleStaffListQueryOptions(),
    enabled: currentUser.data?.role === "agent",
  });
  const articles = isAdmin ? adminArticles : staffArticles;

  const categoryNameById = new Map(
    (categories.data?.items ?? []).map((item) => [item.id, item.name]),
  );

  if (currentUser.isPending || (isStaff && articles.isPending)) {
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

  const intro = isAdmin ? t("introAdmin") : t("introStaff");
  const items = articles.data?.items ?? [];
  const pagination = articles.data?.pagination;

  return (
    <main className="knowledge-articles-page">
      <header className="knowledge-articles-page__head">
        <div>
          <h1>{t("title")}</h1>
          <p>{intro}</p>
        </div>
        {isAdmin && user.businessWritesAllowed ? (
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
        {items.length === 0 ? (
          <p>{isAdmin ? t("emptyAdmin") : t("emptyStaff")}</p>
        ) : (
          <>
            <ul className="knowledge-articles-list">
              {items.map((item) => {
                const href = isAdmin
                  ? `/desk/knowledge/articles/${item.id}/edit`
                  : `/desk/knowledge/articles/${item.id}`;
                const title = item.title;
                const categoryLabel =
                  categoryNameById.get(item.categoryId) ?? item.categoryId;
                return (
                  <li key={item.id} className="knowledge-articles-row">
                    <Link className="knowledge-articles-row__title" href={href}>
                      {title}
                    </Link>
                    <span className="knowledge-articles-row__meta">
                      {categoryLabel}
                      {isAdmin && "publicationState" in item ? (
                        <> · {t(`state.${item.publicationState}`)}</>
                      ) : null}
                      {"publishedAt" in item && item.publishedAt ? (
                        <>
                          {" "}
                          ·{" "}
                          {t("publishedAt", {
                            at: new Date(item.publishedAt).toLocaleString(),
                          })}
                        </>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
            {pagination && pagination.totalPages > 1 ? (
              <p className="knowledge-articles-row__meta">
                {t("pagination", {
                  page: pagination.page,
                  totalPages: pagination.totalPages,
                  totalItems: pagination.totalItems,
                })}
              </p>
            ) : null}
          </>
        )}
      </Card>
    </main>
  );
}
