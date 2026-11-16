"use client";

import { useQuery } from "@tanstack/react-query";
import { FilePlus, LoaderCircle, Search, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { currentUserQueryOptions } from "@/features/auth/queries";
import {
  knowledgeArticleBrowseActive,
  knowledgeArticleListRequest,
} from "@/features/knowledge/knowledge-article-list-request";
import {
  knowledgeArticleAdminListQueryOptions,
  knowledgeArticleStaffListQueryOptions,
  knowledgeCategoryListQueryOptions,
} from "@/features/knowledge/queries";
import { useKnowledgeArticleListFilters } from "@/features/knowledge/use-knowledge-article-list-filters";
import "./knowledge-articles.css";

export function KnowledgeArticlesListWorkspace() {
  const t = useTranslations("knowledgeArticles");
  const currentUser = useQuery(currentUserQueryOptions());
  const accountId = currentUser.data?.id ?? "";
  const identityKey =
    accountId && currentUser.data?.role
      ? `${accountId}:${currentUser.data.role}`
      : null;
  const isAdmin = currentUser.data?.role === "admin";
  const isStaff =
    currentUser.data?.role === "admin" || currentUser.data?.role === "agent";

  const {
    filters,
    appliedFilters,
    page,
    setPage,
    updateFilters,
    clearFilters,
    hasActiveFilters,
    canReset,
  } = useKnowledgeArticleListFilters(identityKey);

  const listRequest = knowledgeArticleListRequest(page, appliedFilters);
  const browsePublished =
    !isAdmin || knowledgeArticleBrowseActive(appliedFilters);

  const categories = useQuery({
    ...knowledgeCategoryListQueryOptions(accountId),
    enabled: Boolean(accountId) && isStaff,
  });
  const adminArticles = useQuery({
    ...knowledgeArticleAdminListQueryOptions(accountId, listRequest),
    enabled: Boolean(accountId) && isAdmin && !browsePublished,
  });
  const staffArticles = useQuery({
    ...knowledgeArticleStaffListQueryOptions(accountId, listRequest),
    enabled:
      Boolean(accountId) &&
      (currentUser.data?.role === "agent" || browsePublished),
  });
  const articles = isAdmin && !browsePublished ? adminArticles : staffArticles;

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
  const totalItems = pagination?.totalItems ?? 0;
  const totalPages = pagination?.totalPages ?? 0;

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

      <div className="knowledge-articles-toolbar">
        <div className="knowledge-articles-search">
          <Search
            aria-hidden
            className="knowledge-articles-search__icon"
            size={16}
          />
          <label className="sr-only" htmlFor="knowledge-articles-search">
            {t("searchLabel")}
          </label>
          <Input
            className="knowledge-articles-search__input"
            id="knowledge-articles-search"
            onChange={(event) => updateFilters({ search: event.target.value })}
            placeholder={t("searchPlaceholder")}
            type="search"
            value={filters.search}
          />
        </div>
        <p className="knowledge-articles-toolbar__note">{t("searchNote")}</p>
      </div>

      <fieldset className="knowledge-articles-chips">
        <legend className="sr-only">{t("categoryFilterLabel")}</legend>
        <button
          className="knowledge-articles-chip"
          type="button"
          aria-pressed={filters.categoryId === null}
          onClick={() => updateFilters({ categoryId: null })}
        >
          {t("allCategories")}
        </button>
        {(categories.data?.items ?? []).map((category) => (
          <button
            key={category.id}
            className="knowledge-articles-chip"
            type="button"
            aria-pressed={filters.categoryId === category.id}
            onClick={() => updateFilters({ categoryId: category.id })}
          >
            {category.name}
          </button>
        ))}
      </fieldset>

      <p className="knowledge-articles-count">
        {t("resultCount", { count: totalItems })}
        {canReset ? (
          <Button
            className="knowledge-articles-reset"
            onClick={clearFilters}
            type="button"
            variant="ghost"
          >
            <X aria-hidden size={14} />
            {t("resetFilters")}
          </Button>
        ) : null}
      </p>

      <Card className="knowledge-articles-panel">
        {articles.isError ? (
          <p
            className="knowledge-articles-alert knowledge-articles-alert--error"
            role="alert"
          >
            {t("loadError")}
            <Button
              className="knowledge-articles-retry"
              onClick={() => void articles.refetch()}
              type="button"
              variant="ghost"
            >
              {t("retry")}
            </Button>
          </p>
        ) : null}
        {!articles.isError && items.length === 0 ? (
          <p>
            {hasActiveFilters
              ? t("emptySearch")
              : isAdmin
                ? t("emptyAdmin")
                : t("emptyStaff")}
          </p>
        ) : null}
        {items.length > 0 ? (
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
                      {isAdmin &&
                      !browsePublished &&
                      "publicationState" in item ? (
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
            {pagination && totalPages > 1 ? (
              <div className="knowledge-articles-pager">
                <p className="knowledge-articles-row__meta">
                  {t("pagination", {
                    page: pagination.page,
                    totalPages: pagination.totalPages,
                    totalItems: pagination.totalItems,
                  })}
                </p>
                <div className="knowledge-articles-pager__actions">
                  <Button
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                    type="button"
                    variant="secondary"
                  >
                    {t("previousPage")}
                  </Button>
                  <Button
                    disabled={page >= totalPages}
                    onClick={() => setPage(page + 1)}
                    type="button"
                    variant="secondary"
                  >
                    {t("nextPage")}
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </Card>
    </main>
  );
}
