"use client";

import type { KnowledgePublicationState } from "@repo/contracts";
import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import {
  AlertTriangle,
  BookOpen,
  Eye,
  FilePlus,
  LoaderCircle,
  RefreshCw,
  Search,
  Shield,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { knowledgeArticleListRequest } from "@/features/knowledge/knowledge-article-list-request";
import { formatKnowledgeDateTime } from "@/features/knowledge/knowledge-format";
import {
  knowledgeFieldFocusClass,
  knowledgePageMainClass as pageMainClass,
} from "@/features/knowledge/knowledge-page-classes";
import {
  knowledgeArticleAdminListQueryOptions,
  knowledgeArticleStaffListQueryOptions,
  knowledgeCategoryListQueryOptions,
} from "@/features/knowledge/queries";
import { useKnowledgeArticleListFilters } from "@/features/knowledge/use-knowledge-article-list-filters";

const stateCardClass =
  "mt-3.5 grid justify-items-center gap-2 rounded-[14px] border border-border bg-card px-5 py-7 text-center shadow-1";

const tagClass =
  "inline-flex h-5 items-center gap-1 rounded-[5px] bg-[var(--surface-3)] px-1.5 text-[11.5px] font-semibold tracking-[0.02em] whitespace-nowrap text-muted-foreground";

const publicationStates = [
  "published",
  "draft",
  "archived",
] as const satisfies readonly KnowledgePublicationState[];

function isPublicationState(
  value: string | null,
): value is KnowledgePublicationState {
  return value !== null && publicationStates.some((state) => state === value);
}

function publicationBadgeClass(
  state: "draft" | "published" | "archived",
): string {
  if (state === "draft") {
    return "border-info-line bg-info-soft text-info";
  }
  if (state === "archived") {
    return "border-closed-line bg-closed-soft text-closed";
  }
  return "border-success-line bg-success-soft text-success";
}

export function KnowledgeArticlesListWorkspace() {
  const t = useTranslations("knowledgeArticles");
  const tArticle = useTranslations("knowledgeArticle");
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
    canReset,
  } = useKnowledgeArticleListFilters(identityKey);

  const listRequest = knowledgeArticleListRequest(page, appliedFilters);

  const categories = useQuery({
    ...knowledgeCategoryListQueryOptions(accountId),
    enabled: Boolean(accountId) && isStaff,
  });
  const adminArticles = useQuery({
    ...knowledgeArticleAdminListQueryOptions(accountId, listRequest),
    enabled: Boolean(accountId) && isAdmin,
  });
  const staffArticles = useQuery({
    ...knowledgeArticleStaffListQueryOptions(accountId, listRequest),
    enabled: Boolean(accountId) && currentUser.data?.role === "agent",
  });
  const articles = isAdmin ? adminArticles : staffArticles;

  const categoryNameById = new Map(
    (categories.data?.items ?? []).map((item) => [item.id, item.name]),
  );

  if (currentUser.isPending || (isStaff && articles.isPending)) {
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
        <div className={stateCardClass}>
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

  const intro = t("listIntro");
  const items = articles.data?.items ?? [];
  const pagination = articles.data?.pagination;
  const totalItems = pagination?.totalItems ?? 0;
  const totalPages = pagination?.totalPages ?? 0;
  const hasContentFilters =
    appliedFilters.search.trim().length > 0 ||
    appliedFilters.categoryId !== null;
  const stateOnlyEmpty =
    isAdmin &&
    !hasContentFilters &&
    appliedFilters.publicationState !== "published";
  const allCategoryCount = (categories.data?.items ?? []).reduce(
    (total, category) => total + category.referenceCount,
    0,
  );

  return (
    <main className={pageMainClass}>
      <header className="mb-[18px] flex flex-wrap items-end justify-between gap-3.5">
        <div className="min-w-0">
          <h1 className="text-[clamp(22px,2.4vw,28px)] font-semibold leading-[1.25] tracking-[-0.018em] text-foreground">
            {t("title")}
          </h1>
          <p className="mt-[5px] text-[13.5px] leading-normal text-muted-foreground">
            {intro}
          </p>
        </div>
        {isAdmin && user.businessWritesAllowed ? (
          <Link
            className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-[7px] border border-foreground bg-foreground px-3 text-[13px] font-semibold text-primary-foreground transition-colors hover:bg-foreground/85"
            href="/desk/knowledge/articles/new"
          >
            <FilePlus aria-hidden size={16} />
            {t("newArticle")}
          </Link>
        ) : null}
      </header>

      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        {isAdmin ? (
          <div className="shrink-0">
            <span className="sr-only" id="knowledge-articles-state-label">
              {t("stateFilterLabel")}
            </span>
            <Select
              items={publicationStates.map((state) => ({
                value: state,
                label: t(`state.${state}`),
              }))}
              value={filters.publicationState}
              onValueChange={(value) => {
                if (isPublicationState(value)) {
                  updateFilters({ publicationState: value });
                }
              }}
            >
              <SelectTrigger
                aria-labelledby="knowledge-articles-state-label"
                className={`h-[38px]! w-[150px]! justify-between rounded-[7px] border border-input bg-card px-2.5 text-[13px]! [&_svg]:size-3.5 [&_svg]:text-muted-foreground ${knowledgeFieldFocusClass}`}
                id="knowledge-articles-state"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start" alignItemWithTrigger={false}>
                {publicationStates.map((state) => (
                  <SelectItem key={state} value={state}>
                    {t(`state.${state}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <div className="relative min-w-0 flex-[1_1_320px] max-w-[520px]">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground"
            size={16}
          />
          <label className="sr-only" htmlFor="knowledge-articles-search">
            {t("searchLabel")}
          </label>
          <Input
            className={`h-[38px] rounded-[7px] border-input pl-8 text-[13px]! ${knowledgeFieldFocusClass}`}
            id="knowledge-articles-search"
            onChange={(event) => updateFilters({ search: event.target.value })}
            placeholder={t("searchPlaceholder")}
            type="search"
            value={filters.search}
          />
        </div>
        <span className={tagClass}>
          <Shield aria-hidden size={11} />
          {t("searchNote")}
        </span>
      </div>

      <fieldset className="mt-3 mb-1 flex min-w-0 flex-wrap gap-2 border-0 p-0">
        <legend className="sr-only">{t("categoryFilterLabel")}</legend>
        <button
          className={cn(
            "inline-flex h-8 cursor-pointer items-center gap-[7px] rounded-[7px] border px-2.5 text-[12.5px]! transition-colors",
            filters.categoryId === null
              ? "border-foreground bg-foreground text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
          )}
          type="button"
          aria-pressed={filters.categoryId === null}
          onClick={() => updateFilters({ categoryId: null })}
        >
          {t("allCategories")}
          <span className="font-mono text-[10.5px] opacity-70">
            {allCategoryCount}
          </span>
        </button>
        {(categories.data?.items ?? []).map((category) => (
          <button
            key={category.id}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center gap-[7px] rounded-[7px] border px-2.5 text-[12.5px]! transition-colors",
              filters.categoryId === category.id
                ? "border-foreground bg-foreground text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
            )}
            type="button"
            aria-pressed={filters.categoryId === category.id}
            onClick={() => updateFilters({ categoryId: category.id })}
          >
            {category.name}
            <span className="font-mono text-[10.5px] opacity-70">
              {category.referenceCount}
            </span>
          </button>
        ))}
      </fieldset>

      <p className="mt-2.5 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
        <Eye aria-hidden className="mt-0.5 shrink-0" size={14} />
        <span>
          {t("roleNoteCountPrefix")}{" "}
          <span className="font-mono tabular-nums">{totalItems}</span>{" "}
          {isAdmin ? t("roleNoteAdmin") : t("roleNoteStaff")}
        </span>
      </p>

      {articles.isError ? (
        <div className={stateCardClass} role="alert">
          <span
            aria-hidden
            className="inline-flex size-10 items-center justify-center rounded-[10px] bg-[var(--surface-3)] text-[var(--ink-2)]"
          >
            <AlertTriangle size={22} />
          </span>
          <h3 className="m-0 text-[15px] font-semibold">
            {t("loadErrorTitle")}
          </h3>
          <p className="m-0 max-w-[48ch] text-[13.5px] leading-[1.55] text-muted-foreground">
            {t("loadErrorBody")}
          </p>
          <Button
            className="text-[13px]! font-semibold!"
            onClick={() => void articles.refetch()}
            size="sm"
            type="button"
            variant="secondary"
          >
            <RefreshCw aria-hidden size={14} />
            {t("retry")}
          </Button>
        </div>
      ) : null}
      {!articles.isError && items.length === 0 ? (
        <div className={stateCardClass} role="status">
          <span
            aria-hidden
            className="inline-flex size-10 items-center justify-center rounded-[10px] bg-[var(--surface-3)] text-[var(--ink-2)]"
          >
            {hasContentFilters ? <Search size={20} /> : <BookOpen size={20} />}
          </span>
          <h3 className="m-0 text-[15px] font-semibold">
            {hasContentFilters
              ? t("emptySearchTitle")
              : stateOnlyEmpty
                ? t("emptyStateTitle", {
                    state: t(`state.${appliedFilters.publicationState}`),
                  })
                : isAdmin
                  ? t("emptyAdminTitle")
                  : t("emptyStaffTitle")}
          </h3>
          <p className="m-0 max-w-[48ch] text-[13.5px] leading-[1.55] text-muted-foreground">
            {hasContentFilters
              ? t("emptySearchBody")
              : stateOnlyEmpty
                ? t("emptyStateBody")
                : isAdmin
                  ? t("emptyAdminBody")
                  : t("emptyStaffBody")}
          </p>
          {canReset ? (
            <Button
              className="text-[13px]! font-semibold!"
              onClick={clearFilters}
              size="sm"
              type="button"
              variant="secondary"
            >
              {t("resetFilters")}
            </Button>
          ) : null}
          {!hasContentFilters &&
          !stateOnlyEmpty &&
          isAdmin &&
          user.businessWritesAllowed ? (
            <Link
              className="inline-flex h-7 items-center justify-center rounded-[7px] border border-border bg-card px-2.5 text-[0.8rem] font-medium text-foreground transition-colors hover:bg-secondary"
              href="/desk/knowledge/articles/new"
            >
              {t("newArticle")}
            </Link>
          ) : null}
        </div>
      ) : null}
      {items.length > 0 ? (
        <>
          <ul className="mt-3.5 grid list-none gap-2.5 p-0">
            {items.map((item) => {
              const categoryLabel =
                categoryNameById.get(item.categoryId) ?? item.categoryId;
              const updatedAt =
                "updatedAt" in item
                  ? formatKnowledgeDateTime(item.updatedAt)
                  : "";
              const visibilityLabel = tArticle(
                `visibilityList.${item.visibility}`,
              );
              const excerpt =
                "excerpt" in item && item.excerpt ? item.excerpt : "";
              return (
                <li key={item.id}>
                  <Link
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[14px] border border-border bg-card px-4 py-3.5 text-inherit no-underline shadow-1 transition-colors hover:border-input max-[640px]:grid-cols-1"
                    href={`/desk/knowledge/articles/${item.id}`}
                  >
                    <div className="min-w-0">
                      <div className="text-[15px] font-semibold break-words text-foreground">
                        {item.title}
                      </div>
                      {excerpt ? (
                        <div className="mt-0.5 text-[13.5px] break-words text-muted-foreground">
                          {excerpt}
                        </div>
                      ) : null}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`${tagClass} bg-accent text-accent-foreground`}
                        >
                          {categoryLabel}
                        </span>
                        <span className="text-[13px] text-muted-foreground">
                          {visibilityLabel}
                        </span>
                        {isAdmin && "publicationState" in item ? (
                          <span
                            className={`inline-flex h-6 items-center gap-1.5 rounded-full border px-2 text-xs font-semibold whitespace-nowrap ${publicationBadgeClass(item.publicationState)}`}
                          >
                            <span
                              aria-hidden
                              className="size-1.5 rounded-full bg-current"
                            />
                            {t(`state.${item.publicationState}`)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 text-right text-xs text-muted-foreground max-[640px]:flex-row max-[640px]:flex-wrap max-[640px]:items-center max-[640px]:justify-start max-[640px]:text-left">
                      <span className="font-mono tabular-nums">{item.id}</span>
                      {updatedAt ? <span>{updatedAt}</span> : null}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          {pagination && totalPages > 1 ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
              <p className="text-[13px] text-muted-foreground">
                {t("pagination", {
                  page: pagination.page,
                  totalPages: pagination.totalPages,
                  totalItems: pagination.totalItems,
                })}
              </p>
              <div className="flex gap-2">
                <Button
                  className="text-[13px]! font-semibold!"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                  size="sm"
                  type="button"
                  variant="secondary"
                >
                  {t("previousPage")}
                </Button>
                <Button
                  className="text-[13px]! font-semibold!"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                  size="sm"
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
    </main>
  );
}
