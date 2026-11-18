"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { knowledgeArticleDetailQueryOptions } from "../queries";

const articlesPath = "/desk/knowledge/articles";
const categoriesPath = "/desk/knowledge/categories";
const articlePathPattern = /^\/desk\/knowledge\/articles\/([^/]+)(\/edit)?$/;

const textCrumbClass =
  "min-w-0 max-w-[48ch] overflow-hidden text-ellipsis whitespace-nowrap font-sans text-[13px] font-medium text-[var(--ink-2)]";

const breadcrumbClass =
  "desk-breadcrumb flex min-w-0 items-center gap-2 text-[13px] text-muted-foreground";

const breadcrumbLinkClass =
  "no-underline hover:text-foreground hover:underline hover:underline-offset-[3px]";

const separatorClass = "desk-breadcrumb__separator text-breadcrumb-separator";

const textCrumbLinkClass = `${textCrumbClass} ${breadcrumbLinkClass}`;

function BreadcrumbSeparator() {
  return (
    <span aria-hidden="true" className={separatorClass}>
      /
    </span>
  );
}

export function KnowledgeBreadcrumb() {
  const t = useTranslations("workspace");
  const tArticles = useTranslations("knowledgeArticles");
  const tArticle = useTranslations("knowledgeArticle");
  const pathname = usePathname();
  const currentUser = useQuery(currentUserQueryOptions());
  const isAdmin = currentUser.data?.role === "admin";
  const articleMatch = pathname.match(articlePathPattern);
  const articleRouteId =
    articleMatch?.[1] === "new" ? "" : (articleMatch?.[1] ?? "");
  const isEdit = Boolean(articleMatch?.[2]);
  const article = useQuery({
    ...knowledgeArticleDetailQueryOptions(
      articleRouteId,
      isAdmin ? "management" : "reading",
    ),
    enabled: false,
  });

  const articleTitle = (() => {
    if (!article.data) return "";
    if ("draft" in article.data) {
      return isEdit
        ? article.data.draft.title
        : (article.data.published?.title ?? article.data.draft.title);
    }
    return article.data.published.title;
  })();

  const knowledgeCrumb = (
    <>
      <Link className={breadcrumbLinkClass} href={articlesPath}>
        {t("knowledge")}
      </Link>
      <BreadcrumbSeparator />
    </>
  );

  if (pathname === categoriesPath) {
    return (
      <nav aria-label={t("breadcrumb")} className={breadcrumbClass}>
        {knowledgeCrumb}
        <span aria-current="page" className={textCrumbClass}>
          {t("knowledgeCategories")}
        </span>
      </nav>
    );
  }

  if (pathname === articlesPath) {
    return (
      <nav aria-label={t("breadcrumb")} className={breadcrumbClass}>
        {knowledgeCrumb}
        <span aria-current="page" className={textCrumbClass}>
          {t("knowledgeArticles")}
        </span>
      </nav>
    );
  }

  if (pathname === `${articlesPath}/new`) {
    return (
      <nav aria-label={t("breadcrumb")} className={breadcrumbClass}>
        {knowledgeCrumb}
        <Link className={breadcrumbLinkClass} href={articlesPath}>
          {t("knowledgeArticles")}
        </Link>
        <BreadcrumbSeparator />
        <span aria-current="page" className={textCrumbClass}>
          {tArticles("newArticle")}
        </span>
      </nav>
    );
  }

  if (!articleRouteId) {
    return (
      <nav aria-label={t("breadcrumb")} className={breadcrumbClass}>
        {knowledgeCrumb}
        <span aria-current="page" className={textCrumbClass}>
          {t("knowledgeArticles")}
        </span>
      </nav>
    );
  }

  return (
    <nav aria-label={t("breadcrumb")} className={breadcrumbClass}>
      {knowledgeCrumb}
      <Link className={breadcrumbLinkClass} href={articlesPath}>
        {t("knowledgeArticles")}
      </Link>
      <BreadcrumbSeparator />
      {isEdit ? (
        <>
          <Link
            className={textCrumbLinkClass}
            href={`${articlesPath}/${articleRouteId}`}
          >
            {articleTitle || "…"}
          </Link>
          <BreadcrumbSeparator />
          <span aria-current="page" className={textCrumbClass}>
            {tArticle("editArticle")}
          </span>
        </>
      ) : (
        <span aria-current="page" className={textCrumbClass}>
          {articleTitle || "…"}
        </span>
      )}
    </nav>
  );
}
