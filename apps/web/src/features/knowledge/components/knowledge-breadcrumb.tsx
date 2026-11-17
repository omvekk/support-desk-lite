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

function BreadcrumbSeparator() {
  return (
    <span aria-hidden="true" className="desk-breadcrumb__separator">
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
      <Link href={articlesPath}>{t("knowledge")}</Link>
      <BreadcrumbSeparator />
    </>
  );

  if (pathname === categoriesPath) {
    return (
      <nav aria-label={t("breadcrumb")} className="desk-breadcrumb">
        {knowledgeCrumb}
        <span
          aria-current="page"
          className="desk-breadcrumb__current desk-breadcrumb__current--text"
        >
          {t("knowledgeCategories")}
        </span>
      </nav>
    );
  }

  if (pathname === articlesPath) {
    return (
      <nav aria-label={t("breadcrumb")} className="desk-breadcrumb">
        {knowledgeCrumb}
        <span
          aria-current="page"
          className="desk-breadcrumb__current desk-breadcrumb__current--text"
        >
          {t("knowledgeArticles")}
        </span>
      </nav>
    );
  }

  if (pathname === `${articlesPath}/new`) {
    return (
      <nav aria-label={t("breadcrumb")} className="desk-breadcrumb">
        {knowledgeCrumb}
        <Link href={articlesPath}>{t("knowledgeArticles")}</Link>
        <BreadcrumbSeparator />
        <span
          aria-current="page"
          className="desk-breadcrumb__current desk-breadcrumb__current--text"
        >
          {tArticles("newArticle")}
        </span>
      </nav>
    );
  }

  if (!articleRouteId) {
    return (
      <nav aria-label={t("breadcrumb")} className="desk-breadcrumb">
        {knowledgeCrumb}
        <span
          aria-current="page"
          className="desk-breadcrumb__current desk-breadcrumb__current--text"
        >
          {t("knowledgeArticles")}
        </span>
      </nav>
    );
  }

  return (
    <nav aria-label={t("breadcrumb")} className="desk-breadcrumb">
      {knowledgeCrumb}
      <Link href={articlesPath}>{t("knowledgeArticles")}</Link>
      <BreadcrumbSeparator />
      {isEdit ? (
        <>
          <Link
            className="desk-breadcrumb__link--text"
            href={`${articlesPath}/${articleRouteId}`}
          >
            {articleTitle || "…"}
          </Link>
          <BreadcrumbSeparator />
          <span
            aria-current="page"
            className="desk-breadcrumb__current desk-breadcrumb__current--text"
          >
            {tArticle("editArticle")}
          </span>
        </>
      ) : (
        <span
          aria-current="page"
          className="desk-breadcrumb__current desk-breadcrumb__current--text"
        >
          {articleTitle || "…"}
        </span>
      )}
    </nav>
  );
}
