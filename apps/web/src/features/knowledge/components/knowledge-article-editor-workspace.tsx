"use client";

import type { KnowledgeArticleManagement } from "@repo/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { clientEnv } from "@/config/env.client";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { MarkdownPreview } from "@/features/knowledge/components/markdown-preview";
import { isKnowledgeArticleManagement } from "@/features/knowledge/knowledge-article-guards";
import {
  knowledgeArticleDetailQueryOptions,
  knowledgeCategoryListQueryOptions,
} from "@/features/knowledge/queries";
import { knowledgeArticleListQueryKey } from "@/features/knowledge/query-keys";
import {
  archiveKnowledgeArticle,
  createKnowledgeArticle,
  publishKnowledgeArticle,
  restoreKnowledgeArticle,
  retryKnowledgeArticleIndex,
  updateKnowledgeArticleDraft,
} from "@/features/knowledge/requests";
import {
  type KnowledgeArticleEditorValues,
  knowledgeArticleEditorSchema,
} from "@/features/knowledge/schemas";
import { ApiHttpError } from "@/lib/api/http-client";
import "./knowledge-articles.css";

type EditorTab = "edit" | "preview";

type SavePhase = "idle" | "saving" | "saved" | "error";
type PublishPhase = "idle" | "publishing" | "published" | "error";
type ArchivePhase = "idle" | "archiving" | "archived" | "error";
type RestorePhase = "idle" | "restoring" | "restored" | "error";

const emptyValues: KnowledgeArticleEditorValues = {
  title: "",
  body: "",
  categoryId: "",
  visibility: "public",
};

function valuesFromArticle(article: KnowledgeArticleManagement) {
  return {
    title: article.draft.title,
    body: article.draft.body,
    categoryId: article.draft.categoryId,
    visibility: article.draft.visibility,
  };
}

function valuesKey(values: KnowledgeArticleEditorValues) {
  return JSON.stringify(values);
}

export function KnowledgeArticleEditorWorkspace({
  articleId,
}: {
  articleId?: string;
}) {
  const t = useTranslations("knowledgeEditor");
  const router = useRouter();
  const queryClient = useQueryClient();
  const currentUser = useQuery(currentUserQueryOptions());
  const accountId = currentUser.data?.id ?? "";
  const categories = useQuery({
    ...knowledgeCategoryListQueryOptions(accountId),
    enabled: Boolean(accountId),
  });
  const createdArticleIdRef = useRef<string | undefined>(undefined);
  const effectiveArticleId = articleId ?? createdArticleIdRef.current;
  const article = useQuery({
    ...knowledgeArticleDetailQueryOptions(effectiveArticleId ?? ""),
    enabled: Boolean(effectiveArticleId),
  });

  const [tab, setTab] = useState<EditorTab>("edit");
  const [values, setValues] =
    useState<KnowledgeArticleEditorValues>(emptyValues);
  const [baselineVersion, setBaselineVersion] = useState(1);
  const [savePhase, setSavePhase] = useState<SavePhase>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [publishPhase, setPublishPhase] = useState<PublishPhase>("idle");
  const [publishError, setPublishError] = useState<string | null>(null);
  const [archivePhase, setArchivePhase] = useState<ArchivePhase>("idle");
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [restorePhase, setRestorePhase] = useState<RestorePhase>("idle");
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const hydratedRef = useRef(false);
  const lastSavedKeyRef = useRef<string>("");
  const saveRequestKeyRef = useRef<string>("");

  useEffect(() => {
    const first = categories.data?.items[0]?.id;
    if (first && !values.categoryId) {
      setValues((current) => ({ ...current, categoryId: first }));
    }
  }, [categories.data?.items, values.categoryId]);

  useEffect(() => {
    if (!articleId && !createdArticleIdRef.current) {
      hydratedRef.current = true;
      lastSavedKeyRef.current = valuesKey(emptyValues);
      return;
    }
    if (!article.data || !isKnowledgeArticleManagement(article.data)) return;
    if (hydratedRef.current) return;
    const fromServer = valuesFromArticle(article.data);
    setValues(fromServer);
    setBaselineVersion(article.data.editVersion);
    lastSavedKeyRef.current = valuesKey(fromServer);
    hydratedRef.current = true;
  }, [articleId, article.data]);

  const currentKey = valuesKey(values);
  const isDirty = currentKey !== lastSavedKeyRef.current;

  const unsavedWarning = useCallback(
    (event: BeforeUnloadEvent) => {
      if (!isDirty) return;
      event.preventDefault();
      event.returnValue = "";
    },
    [isDirty],
  );

  useEffect(() => {
    window.addEventListener("beforeunload", unsavedWarning);
    return () => window.removeEventListener("beforeunload", unsavedWarning);
  }, [unsavedWarning]);

  useEffect(() => {
    if (!isDirty) return;
    const handleDocumentClick = (event: globalThis.MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!anchor || anchor.getAttribute("target") === "_blank") return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      let path: string;
      try {
        const url = new URL(href, window.location.href);
        if (url.origin !== window.location.origin) return;
        path = url.pathname + url.search;
      } catch {
        return;
      }
      if (path === window.location.pathname + window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      if (window.confirm(t("navigation.unsavedConfirm"))) {
        router.push(path);
      }
    };
    document.addEventListener("click", handleDocumentClick, true);
    return () =>
      document.removeEventListener("click", handleDocumentClick, true);
  }, [isDirty, router, t]);

  const managementArticle =
    article.data && isKnowledgeArticleManagement(article.data)
      ? article.data
      : null;

  const isArchived = managementArticle?.publicationState === "archived";
  const indexing = managementArticle?.indexing;

  const archiveMutation = useMutation({
    mutationFn: async () => {
      if (!effectiveArticleId) throw new Error(t("publishErrors.needsArticle"));
      return archiveKnowledgeArticle(
        clientEnv.NEXT_PUBLIC_API_URL,
        effectiveArticleId,
        {
          expectedEditVersion: baselineVersion,
        },
      );
    },
    onMutate: () => {
      setArchivePhase("archiving");
      setArchiveError(null);
    },
    onSuccess: async (archived) => {
      setArchivePhase("archived");
      setBaselineVersion(archived.editVersion);
      await queryClient.invalidateQueries({
        queryKey: knowledgeArticleListQueryKey,
      });
      await queryClient.invalidateQueries({
        queryKey: ["knowledge-article", archived.id],
      });
    },
    onError: (error) => {
      setArchivePhase("error");
      if (error instanceof ApiHttpError && error.status === 409) {
        setArchiveError(t("archiveErrors.conflict"));
      } else if (error instanceof ApiHttpError && error.status === 422) {
        setArchiveError(t("archiveErrors.unavailable"));
      } else if (error instanceof Error) {
        setArchiveError(error.message);
      } else {
        setArchiveError(t("archiveErrors.failed"));
      }
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async () => {
      if (!effectiveArticleId) throw new Error(t("publishErrors.needsArticle"));
      return restoreKnowledgeArticle(
        clientEnv.NEXT_PUBLIC_API_URL,
        effectiveArticleId,
        {
          expectedEditVersion: baselineVersion,
        },
      );
    },
    onMutate: () => {
      setRestorePhase("restoring");
      setRestoreError(null);
    },
    onSuccess: async (restored) => {
      setRestorePhase("restored");
      const nextValues = valuesFromArticle(restored);
      setValues(nextValues);
      setBaselineVersion(restored.editVersion);
      lastSavedKeyRef.current = valuesKey(nextValues);
      hydratedRef.current = true;
      await queryClient.invalidateQueries({
        queryKey: knowledgeArticleListQueryKey,
      });
      await queryClient.invalidateQueries({
        queryKey: ["knowledge-article", restored.id],
      });
    },
    onError: (error) => {
      setRestorePhase("error");
      if (error instanceof ApiHttpError && error.status === 409) {
        setRestoreError(t("restoreErrors.conflict"));
      } else if (error instanceof ApiHttpError && error.status === 422) {
        setRestoreError(t("restoreErrors.unavailable"));
      } else if (error instanceof Error) {
        setRestoreError(error.message);
      } else {
        setRestoreError(t("restoreErrors.failed"));
      }
    },
  });

  useEffect(() => {
    if (!effectiveArticleId) return;
    if (indexing?.status !== "pending" && indexing?.status !== "processing") {
      return;
    }
    const interval = window.setInterval(() => {
      void queryClient.invalidateQueries({
        queryKey: ["knowledge-article", effectiveArticleId],
      });
    }, 3000);
    return () => window.clearInterval(interval);
  }, [effectiveArticleId, indexing?.status, queryClient]);

  const publishMutation = useMutation({
    mutationFn: async () => {
      if (!effectiveArticleId) throw new Error(t("publishErrors.needsArticle"));
      return publishKnowledgeArticle(
        clientEnv.NEXT_PUBLIC_API_URL,
        effectiveArticleId,
        {
          expectedEditVersion: baselineVersion,
        },
      );
    },
    onMutate: () => {
      setPublishPhase("publishing");
      setPublishError(null);
    },
    onSuccess: async (published) => {
      setPublishPhase("published");
      setBaselineVersion(published.editVersion);
      await queryClient.invalidateQueries({
        queryKey: knowledgeArticleListQueryKey,
      });
      await queryClient.invalidateQueries({
        queryKey: ["knowledge-article", published.id],
      });
    },
    onError: (error) => {
      setPublishPhase("error");
      if (error instanceof ApiHttpError && error.status === 409) {
        setPublishError(t("publishErrors.conflict"));
      } else if (error instanceof Error) {
        setPublishError(error.message);
      } else {
        setPublishError(t("publishErrors.failed"));
      }
    },
  });

  const retryIndexMutation = useMutation({
    mutationFn: async () => {
      if (!effectiveArticleId) throw new Error(t("publishErrors.needsArticle"));
      return retryKnowledgeArticleIndex(
        clientEnv.NEXT_PUBLIC_API_URL,
        effectiveArticleId,
        { expectedEditVersion: baselineVersion },
      );
    },
    onSuccess: async (retried) => {
      setBaselineVersion(retried.editVersion);
      await queryClient.invalidateQueries({
        queryKey: ["knowledge-article", retried.id],
      });
    },
    onError: (error) => {
      if (error instanceof ApiHttpError && error.status === 409) {
        setPublishError(t("publishErrors.retryConflict"));
      } else if (error instanceof ApiHttpError && error.status === 422) {
        setPublishError(t("publishErrors.retryUnavailable"));
      }
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const parsed = knowledgeArticleEditorSchema.safeParse(values);
      if (!parsed.success) {
        throw new Error(t("validation.form"));
      }
      const payload = parsed.data;
      if (effectiveArticleId) {
        return updateKnowledgeArticleDraft(
          clientEnv.NEXT_PUBLIC_API_URL,
          effectiveArticleId,
          {
            ...payload,
            expectedEditVersion: baselineVersion,
          },
        );
      }
      return createKnowledgeArticle(clientEnv.NEXT_PUBLIC_API_URL, payload);
    },
    onMutate: () => {
      setSavePhase("saving");
      setSaveError(null);
      saveRequestKeyRef.current = valuesKey(values);
    },
    onSuccess: async (saved) => {
      const nextValues = valuesFromArticle(saved);
      setBaselineVersion(saved.editVersion);
      lastSavedKeyRef.current = valuesKey(nextValues);
      if (valuesKey(values) === saveRequestKeyRef.current) {
        setValues(nextValues);
      }
      setSavePhase("saved");
      await queryClient.invalidateQueries({
        queryKey: knowledgeArticleListQueryKey,
      });
      if (!articleId) {
        createdArticleIdRef.current = saved.id;
        if (valuesKey(values) === saveRequestKeyRef.current) {
          router.replace(`/desk/knowledge/articles/${saved.id}/edit`);
        }
      } else {
        await queryClient.invalidateQueries({
          queryKey: ["knowledge-article", articleId],
        });
      }
    },
    onError: (error) => {
      setSavePhase("error");
      if (error instanceof ApiHttpError && error.status === 409) {
        setSaveError(t("errors.conflict"));
      } else if (error instanceof Error) {
        setSaveError(error.message);
      } else {
        setSaveError(t("errors.save"));
      }
    },
  });

  const saveStateLabel = useMemo(() => {
    if (savePhase === "saving") return t("saveState.saving");
    if (savePhase === "saved" && !isDirty) return t("saveState.saved");
    if (isDirty) return t("saveState.unsaved");
    return t("saveState.saved");
  }, [savePhase, isDirty, t]);

  const loading =
    currentUser.isPending ||
    categories.isPending ||
    (effectiveArticleId ? article.isPending : false);

  if (loading) {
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

  const categoryItems = categories.data?.items ?? [];
  const defaultCategoryId = categoryItems[0]?.id ?? "";
  const effectiveCategoryId = values.categoryId || defaultCategoryId;

  return (
    <main className="knowledge-articles-page">
      <header className="knowledge-articles-page__head">
        <div>
          <h1>{effectiveArticleId ? t("editTitle") : t("newTitle")}</h1>
          <p>{t("intro")}</p>
        </div>
        <span className="knowledge-editor-save-state" role="status">
          {saveStateLabel}
        </span>
      </header>
      <Card className="knowledge-editor-panel">
        {isArchived ? (
          <p className="knowledge-editor-alert" role="status">
            {t("archived.banner")}
          </p>
        ) : null}
        {archiveError ? (
          <p
            className="knowledge-editor-alert knowledge-editor-alert--error"
            role="alert"
          >
            {archiveError}
          </p>
        ) : null}
        {restoreError ? (
          <p
            className="knowledge-editor-alert knowledge-editor-alert--error"
            role="alert"
          >
            {restoreError}
          </p>
        ) : null}
        {saveError ? (
          <p
            className="knowledge-editor-alert knowledge-editor-alert--error"
            role="alert"
          >
            {saveError}
          </p>
        ) : null}
        <div className="field">
          <label htmlFor="kb-title">{t("fields.title")}</label>
          <Input
            disabled={isArchived}
            id="kb-title"
            maxLength={120}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                title: event.target.value,
              }))
            }
            value={values.title}
          />
        </div>
        <div className="field">
          <label htmlFor="kb-category">{t("fields.category")}</label>
          <select
            disabled={isArchived}
            id="kb-category"
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                categoryId: event.target.value,
              }))
            }
            value={effectiveCategoryId}
          >
            {categoryItems.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <span id="kb-visibility-label">{t("fields.visibility")}</span>
          <div role="radiogroup" aria-labelledby="kb-visibility-label">
            <label>
              <input
                checked={values.visibility === "public"}
                disabled={isArchived}
                name="visibility"
                onChange={() =>
                  setValues((c) => ({ ...c, visibility: "public" }))
                }
                type="radio"
                value="public"
              />
              {t("visibility.public")}
            </label>
            <label>
              <input
                checked={values.visibility === "internal"}
                disabled={isArchived}
                onChange={() =>
                  setValues((c) => ({ ...c, visibility: "internal" }))
                }
                name="visibility"
                type="radio"
                value="internal"
              />
              {t("visibility.internal")}
            </label>
          </div>
        </div>
        <div
          className="knowledge-editor-tabs"
          role="tablist"
          aria-label={t("tabsLabel")}
        >
          <button
            aria-selected={tab === "edit"}
            className="knowledge-editor-tab"
            onClick={() => setTab("edit")}
            role="tab"
            type="button"
          >
            {t("tabEdit")}
          </button>
          <button
            aria-selected={tab === "preview"}
            className="knowledge-editor-tab"
            onClick={() => setTab("preview")}
            role="tab"
            type="button"
          >
            {t("tabPreview")}
          </button>
          <span className="knowledge-articles-row__meta">
            {values.body.length} / 20000
          </span>
        </div>
        {tab === "edit" ? (
          <textarea
            aria-label={t("fields.body")}
            className="knowledge-editor-body textarea"
            disabled={isArchived}
            maxLength={20000}
            onChange={(event) =>
              setValues((current) => ({ ...current, body: event.target.value }))
            }
            value={values.body}
          />
        ) : (
          <MarkdownPreview body={values.body} emptyLabel={t("previewEmpty")} />
        )}
        <p className="knowledge-articles-row__meta">{t("previewHint")}</p>
        {effectiveArticleId && isArchived ? (
          <Card className="knowledge-editor-panel knowledge-editor-publish-panel">
            <Button
              disabled={
                !user.businessWritesAllowed || restoreMutation.isPending
              }
              onClick={() => restoreMutation.mutate()}
              type="button"
            >
              {restoreMutation.isPending
                ? t("archived.restoring")
                : t("archived.restoreAction")}
            </Button>
            {restorePhase === "restored" ? (
              <p className="knowledge-editor-alert" role="status">
                {t("archived.restoredSuccess")}
              </p>
            ) : null}
          </Card>
        ) : null}
        {effectiveArticleId && !isArchived ? (
          <Card className="knowledge-editor-panel knowledge-editor-publish-panel">
            <h2>{t("publish.title")}</h2>
            {managementArticle?.published ? (
              <p className="knowledge-articles-row__meta">
                {t("publish.currentRelease", {
                  at: managementArticle.published.publishedAt,
                })}
              </p>
            ) : null}
            {publishError ? (
              <p
                className="knowledge-editor-alert knowledge-editor-alert--error"
                role="alert"
              >
                {publishError}
              </p>
            ) : null}
            <Button
              disabled={
                !user.businessWritesAllowed ||
                isDirty ||
                publishMutation.isPending
              }
              onClick={() => publishMutation.mutate()}
              type="button"
            >
              {publishMutation.isPending
                ? t("publish.publishing")
                : t("publish.action")}
            </Button>
            {isDirty ? (
              <p className="knowledge-editor-disabled-reason" role="status">
                {t("publish.unsavedHint")}
              </p>
            ) : null}
            <p className="knowledge-articles-row__meta">
              {t("publish.summary")}
            </p>
            <section aria-labelledby="kb-index-title">
              <h2 id="kb-index-title">{t("indexing.title")}</h2>
              {indexing ? (
                <>
                  <p className="knowledge-articles-row__meta">
                    {indexing.status === "not_applicable"
                      ? t("indexing.notApplicable")
                      : indexing.status === "failed"
                        ? t("indexing.failed")
                        : t(`indexing.${indexing.status}`)}
                  </p>
                  {indexing.status === "failed" ? (
                    <>
                      <p className="knowledge-articles-row__meta">
                        {t("indexing.failureReason", {
                          reason: indexing.failureReason,
                        })}
                      </p>
                      <Button
                        disabled={
                          !user.businessWritesAllowed ||
                          retryIndexMutation.isPending
                        }
                        onClick={() => retryIndexMutation.mutate()}
                        type="button"
                      >
                        {retryIndexMutation.isPending
                          ? t("indexing.retrying")
                          : t("indexing.retry")}
                      </Button>
                    </>
                  ) : null}
                </>
              ) : null}
            </section>
            {publishPhase === "published" ? (
              <p className="knowledge-editor-alert" role="status">
                {t("publish.success")}
              </p>
            ) : null}
            <section aria-labelledby="kb-archive-title">
              <h2 id="kb-archive-title">{t("archived.archiveAction")}</h2>
              <Button
                disabled={
                  !user.businessWritesAllowed ||
                  isDirty ||
                  archiveMutation.isPending
                }
                onClick={() => archiveMutation.mutate()}
                type="button"
                variant="secondary"
              >
                {archiveMutation.isPending
                  ? t("archived.archiving")
                  : t("archived.archiveAction")}
              </Button>
              {isDirty ? (
                <p className="knowledge-editor-disabled-reason" role="status">
                  {t("publish.unsavedHint")}
                </p>
              ) : null}
              {archivePhase === "archived" ? (
                <p className="knowledge-editor-alert" role="status">
                  {t("archived.archivedSuccess")}
                </p>
              ) : null}
            </section>
          </Card>
        ) : null}
        <div className="knowledge-editor-save-row">
          <Button
            disabled={
              isArchived ||
              !user.businessWritesAllowed ||
              saveMutation.isPending
            }
            onClick={() => saveMutation.mutate()}
            type="button"
          >
            {saveMutation.isPending ? t("saving") : t("saveDraft")}
          </Button>
          <Link
            className="workspace-primary-link"
            href="/desk/knowledge/articles"
          >
            {t("backToList")}
          </Link>
        </div>
        {!user.businessWritesAllowed ? (
          <p className="knowledge-articles-row__meta">{t("readOnlyNotice")}</p>
        ) : null}
      </Card>
    </main>
  );
}
