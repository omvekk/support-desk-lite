"use client";

import type { KnowledgeArticleManagement } from "@repo/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LoaderCircle,
  RefreshCw,
  Send,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { clientEnv } from "@/config/env.client";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { MarkdownPreview } from "@/features/knowledge/components/markdown-preview";
import { runKnowledgeWriteAction } from "@/features/knowledge/demo-action";
import { isKnowledgeArticleManagement } from "@/features/knowledge/knowledge-article-guards";
import { formatKnowledgeDateTime } from "@/features/knowledge/knowledge-format";
import {
  knowledgeFieldFocusClass,
  knowledgePageMainClass as pageMainClass,
} from "@/features/knowledge/knowledge-page-classes";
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

type EditorTab = "edit" | "preview";

type SavePhase = "idle" | "saving" | "saved" | "error";
type PublishPhase = "idle" | "publishing" | "published" | "error";
type ArchivePhase = "idle" | "archiving" | "archived" | "error";
type RestorePhase = "idle" | "restoring" | "restored" | "error";
type DemoBlockedAction =
  | "save"
  | "publish"
  | "retryIndex"
  | "restore"
  | "archive";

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
  const tWorkspace = useTranslations("workspace");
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
  const [demoBlockedAction, setDemoBlockedAction] =
    useState<DemoBlockedAction | null>(null);
  const hydratedRef = useRef(false);
  const lastSavedKeyRef = useRef<string>("");
  const saveRequestKeyRef = useRef<string>("");

  useEffect(() => {
    const first = categories.data?.items[0]?.id;
    if (!first || values.categoryId) {
      return;
    }
    setValues((current) => ({ ...current, categoryId: first }));
    if (!articleId && lastSavedKeyRef.current === valuesKey(emptyValues)) {
      lastSavedKeyRef.current = valuesKey({
        ...emptyValues,
        categoryId: first,
      });
    }
  }, [articleId, categories.data?.items, values.categoryId]);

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
      setRestorePhase("idle");
      setRestoreError(null);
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
      setArchivePhase("idle");
      setArchiveError(null);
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
      setArchivePhase("idle");
      setRestorePhase("idle");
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
      setArchivePhase("idle");
      setRestorePhase("idle");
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
  if (user?.role !== "admin") {
    return (
      <main className={pageMainClass}>
        <div className="grid justify-items-start gap-3 rounded-[14px] border border-border bg-card px-5 py-7">
          <h1 className="m-0 text-[15px] font-semibold">
            {t("forbiddenTitle")}
          </h1>
          <p className="m-0 text-[13.5px] text-muted-foreground">
            {t("forbiddenBody")}
          </p>
          <Link
            className="inline-flex min-h-9 items-center justify-center rounded-[7px] bg-foreground px-3 text-[13px] font-semibold text-primary-foreground transition-colors hover:bg-foreground/85"
            href="/desk/knowledge/articles"
          >
            {t("backToList")}
          </Link>
        </div>
      </main>
    );
  }

  const categoryItems = categories.data?.items ?? [];
  const defaultCategoryId = categoryItems[0]?.id ?? "";
  const effectiveCategoryId = values.categoryId || defaultCategoryId;

  const saveToneClass =
    savePhase === "error"
      ? "text-danger"
      : savePhase === "saving" || isDirty
        ? "text-warning"
        : "text-success";

  const showSavedIcon =
    savePhase !== "error" && savePhase !== "saving" && !isDirty;

  const lifecycleNotice =
    archivePhase === "archived"
      ? t("archived.archivedSuccess")
      : restorePhase === "restored"
        ? t("archived.restoredSuccess")
        : null;

  const indexBadgeClass =
    indexing?.status === "failed"
      ? "border-danger-line bg-danger-soft text-danger"
      : indexing?.status === "pending"
        ? "border-warning-line bg-warning-soft text-warning"
        : indexing?.status === "processing"
          ? "border-accent-line bg-accent text-accent-foreground"
          : indexing?.status === "available"
            ? "border-success-line bg-success-soft text-success"
            : "border-border bg-secondary text-muted-foreground";

  const panelClass =
    "overflow-hidden rounded-[14px] border border-border bg-card shadow-1";
  const panelHeadClass =
    "flex items-center gap-2 border-b border-[var(--line-soft)] px-4 py-[13px]";
  const panelTitleClass =
    "m-0 text-[13.5px] font-semibold tracking-[0.01em] text-foreground";
  const panelBodyClass = "grid gap-[13px] px-4 py-3.5";
  const fieldLabelClass =
    "text-[13px] font-semibold leading-[1.4] text-[var(--ink-2)]";
  const hintClass = "m-0 text-[12.5px] leading-normal text-muted-foreground";
  const inputClass = `h-[38px] rounded-[7px] border-input text-[15px]! ${knowledgeFieldFocusClass}`;
  const demoActionFeedback = (action: DemoBlockedAction) =>
    demoBlockedAction === action ? (
      <p
        aria-live="polite"
        className="m-0 rounded-[7px] border border-warning-line bg-warning-soft px-3 py-2.5 text-[13.5px] leading-[1.55] text-warning"
        role="status"
      >
        {tWorkspace("demoActionUnavailable")}
      </p>
    ) : null;

  return (
    <main className={pageMainClass}>
      <header className="mb-[18px]">
        <h1 className="text-[clamp(22px,2.4vw,28px)] font-semibold leading-[1.25] tracking-[-0.018em] text-foreground">
          {effectiveArticleId ? t("editTitle") : t("newTitle")}
        </h1>
        <p className="mt-[5px] text-[13.5px] leading-normal text-muted-foreground">
          {effectiveArticleId
            ? t("editSubtitle", { id: effectiveArticleId })
            : t("newSubtitle")}
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-4 min-[921px]:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid min-w-0 gap-3.5">
          <section className={panelClass}>
            <div className={panelHeadClass}>
              <h2 className={panelTitleClass}>{t("panelContent")}</h2>
              <span aria-hidden className="flex-1" />
              <span
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 text-[13px] ${saveToneClass}`}
                role="status"
              >
                {showSavedIcon ? <CheckCircle2 aria-hidden size={14} /> : null}
                {saveStateLabel}
              </span>
            </div>
            <div className={panelBodyClass}>
              {isArchived ? (
                <p
                  className="m-0 rounded-[7px] border border-warning-line bg-warning-soft px-3 py-2.5 text-[13.5px] leading-[1.55] text-warning"
                  role="status"
                >
                  {t("archived.banner")}
                </p>
              ) : null}
              {lifecycleNotice ? (
                <p
                  className="m-0 rounded-[7px] border border-success-line bg-success-soft px-3 py-2.5 text-[13.5px] leading-[1.55] text-success"
                  role="status"
                >
                  {lifecycleNotice}
                </p>
              ) : null}
              <div className="grid gap-1.5">
                <label className={fieldLabelClass} htmlFor="kb-title">
                  {t("fields.title")}
                  <span className="ml-0.5 text-destructive">*</span>
                </label>
                <Input
                  className={inputClass}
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

              <Tabs
                className="grid gap-[13px]"
                onValueChange={(value) => {
                  if (value === "edit" || value === "preview") setTab(value);
                }}
                value={tab}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <TabsList aria-label={t("tabsLabel")}>
                    <TabsTab value="edit" variant="segmented">
                      {t("tabEdit")}
                    </TabsTab>
                    <TabsTab value="preview" variant="segmented">
                      {t("tabPreview")}
                    </TabsTab>
                  </TabsList>
                  <span className="ml-auto font-mono text-[12.5px] text-muted-foreground">
                    {values.body.length} / 20000
                  </span>
                </div>

                <TabsPanel className="grid gap-1.5" keepMounted value="edit">
                  <label className={fieldLabelClass} htmlFor="kb-body">
                    {t("fields.body")}
                  </label>
                  <Textarea
                    aria-label={t("fields.body")}
                    className={`field-sizing-fixed min-h-[280px] resize-y rounded-[7px] border-input px-2.5 py-2 font-mono text-[13.5px]! leading-[1.65]! ${knowledgeFieldFocusClass}`}
                    disabled={isArchived}
                    id="kb-body"
                    maxLength={20000}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        body: event.target.value,
                      }))
                    }
                    value={values.body}
                  />
                  <span className={hintClass}>{t("bodyHint")}</span>
                </TabsPanel>
                <TabsPanel className="grid gap-1.5" value="preview">
                  <MarkdownPreview
                    body={values.body}
                    emptyLabel={t("previewEmpty")}
                  />
                  <span className={hintClass}>{t("previewHint")}</span>
                </TabsPanel>
              </Tabs>

              {saveError ? (
                <p
                  className="m-0 rounded-[7px] border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-[13.5px] leading-[1.55] text-destructive"
                  role="alert"
                >
                  {saveError}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  disabled={isArchived || saveMutation.isPending}
                  className="text-[13px]! font-semibold!"
                  onClick={() =>
                    runKnowledgeWriteAction(
                      user.businessWritesAllowed,
                      () => {
                        setDemoBlockedAction(null);
                        saveMutation.mutate();
                      },
                      () => setDemoBlockedAction("save"),
                    )
                  }
                  size="sm"
                  type="button"
                  variant="secondary"
                >
                  {saveMutation.isPending ? t("saving") : t("saveDraft")}
                </Button>
                <span className={hintClass}>{t("saveHint")}</span>
              </div>
              {demoActionFeedback("save")}
            </div>
          </section>
        </div>

        <aside className="grid gap-3.5">
          <section className={panelClass}>
            <div className={panelHeadClass}>
              <h2 className={panelTitleClass}>{t("panelMeta")}</h2>
            </div>
            <div className={panelBodyClass}>
              <div className="grid gap-1.5">
                <label className={fieldLabelClass} htmlFor="kb-category">
                  {t("fields.category")}
                </label>
                <Select
                  disabled={isArchived}
                  items={categoryItems.map((item) => ({
                    value: item.id,
                    label: item.name,
                  }))}
                  onValueChange={(value) => {
                    if (!value) return;
                    setValues((current) => ({
                      ...current,
                      categoryId: value,
                    }));
                  }}
                  value={effectiveCategoryId}
                >
                  <SelectTrigger
                    aria-label={t("fields.category")}
                    className="h-[38px]! w-full justify-between rounded-[7px] border border-input bg-card px-2.5 py-2 text-[15px]! leading-[normal]! hover:border-input-hover focus-visible:border-ring! focus-visible:outline-none! focus-visible:ring-3 focus-visible:ring-ring/10 disabled:cursor-not-allowed disabled:bg-input/50 [&_svg]:size-3.5 [&_svg]:text-muted-foreground"
                    id="kb-category"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="start" alignItemWithTrigger={false}>
                    {categoryItems.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className={hintClass}>{t("categoryHint")}</span>
              </div>

              <fieldset className="m-0 grid gap-2 border-0 p-0">
                <legend className={`mb-1.5 ${fieldLabelClass}`}>
                  {t("fields.visibility")}
                </legend>
                <label className="grid cursor-pointer grid-cols-[auto_1fr] gap-x-2.5 gap-y-0.5 rounded-[7px] border border-input px-3 py-2.5 text-foreground has-checked:border-primary has-checked:bg-accent">
                  <input
                    checked={values.visibility === "public"}
                    className="mt-1 accent-[var(--accent)]"
                    disabled={isArchived}
                    name="visibility"
                    onChange={() =>
                      setValues((current) => ({
                        ...current,
                        visibility: "public",
                      }))
                    }
                    type="radio"
                    value="public"
                  />
                  <strong className="text-sm font-semibold">
                    {t("visibility.public")}
                  </strong>
                  <span className="col-start-2 text-[12.5px] text-muted-foreground">
                    {t("visibilityPublicHint")}
                  </span>
                </label>
                <label className="grid cursor-pointer grid-cols-[auto_1fr] gap-x-2.5 gap-y-0.5 rounded-[7px] border border-input px-3 py-2.5 text-foreground has-checked:border-primary has-checked:bg-accent">
                  <input
                    checked={values.visibility === "internal"}
                    className="mt-1 accent-[var(--accent)]"
                    disabled={isArchived}
                    name="visibility"
                    onChange={() =>
                      setValues((current) => ({
                        ...current,
                        visibility: "internal",
                      }))
                    }
                    type="radio"
                    value="internal"
                  />
                  <strong className="text-sm font-semibold">
                    {t("visibility.internal")}
                  </strong>
                  <span className="col-start-2 text-[12.5px] text-muted-foreground">
                    {t("visibilityInternalHint")}
                  </span>
                </label>
              </fieldset>
            </div>
          </section>

          {!isArchived ? (
            <section className={panelClass}>
              <div className={panelHeadClass}>
                <h2 className={panelTitleClass}>{t("panelPublish")}</h2>
              </div>
              <div className={panelBodyClass}>
                {managementArticle?.published ? (
                  <div className="flex flex-wrap items-center gap-2 text-[13.5px] text-success">
                    <span
                      aria-hidden
                      className="size-[7px] rounded-full bg-current"
                    />
                    <span>
                      {t("publish.currentRelease", {
                        at: formatKnowledgeDateTime(
                          managementArticle.published.publishedAt,
                        ),
                      })}
                    </span>
                  </div>
                ) : (
                  <p className={hintClass}>{t("notPublished")}</p>
                )}
                <Button
                  className="w-full bg-foreground text-[14px]! font-semibold! text-primary-foreground hover:bg-foreground/85"
                  disabled={
                    !effectiveArticleId || isDirty || publishMutation.isPending
                  }
                  onClick={() =>
                    runKnowledgeWriteAction(
                      user.businessWritesAllowed,
                      () => {
                        setDemoBlockedAction(null);
                        publishMutation.mutate();
                      },
                      () => setDemoBlockedAction("publish"),
                    )
                  }
                  type="button"
                >
                  <Send aria-hidden size={15} />
                  {publishMutation.isPending
                    ? t("publish.publishing")
                    : t("publish.action")}
                </Button>
                {demoActionFeedback("publish")}
                {isDirty ? (
                  <p
                    className="m-0 flex items-start gap-1.5 text-[12.5px] leading-normal text-warning"
                    role="status"
                  >
                    <AlertTriangle aria-hidden size={14} />
                    {t("publish.unsavedHint")}
                  </p>
                ) : null}
                {!effectiveArticleId && !isDirty ? (
                  <p className="m-0 flex items-start gap-1.5 text-[12.5px] leading-normal text-warning">
                    <AlertTriangle aria-hidden size={14} />
                    {t("publishErrors.needsArticle")}
                  </p>
                ) : null}
                {publishError ? (
                  <p
                    className="m-0 rounded-[7px] border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-[13.5px] leading-[1.55] text-destructive"
                    role="alert"
                  >
                    {publishError}
                  </p>
                ) : null}
                {publishPhase === "published" ? (
                  <p
                    className="m-0 rounded-[7px] border border-success-line bg-success-soft px-3 py-2.5 text-[13.5px] leading-[1.55] text-success"
                    role="status"
                  >
                    {t("publish.success")}
                  </p>
                ) : null}
                <p className={hintClass}>{t("publishHint")}</p>
              </div>
            </section>
          ) : null}

          {!isArchived ? (
            <section className={panelClass}>
              <div className={panelHeadClass}>
                <h2 className={panelTitleClass}>{t("panelIndex")}</h2>
              </div>
              <div className={panelBodyClass}>
                {indexing ? (
                  <>
                    <span
                      className={`inline-flex h-6 w-fit items-center gap-1.5 rounded-full border px-2 text-xs font-semibold whitespace-nowrap ${indexBadgeClass}`}
                    >
                      {indexing.status === "available" ? (
                        <CheckCircle2 aria-hidden size={12} />
                      ) : indexing.status === "failed" ? (
                        <AlertTriangle aria-hidden size={12} />
                      ) : indexing.status === "processing" ? (
                        <LoaderCircle
                          aria-hidden
                          className="animate-spin"
                          size={12}
                        />
                      ) : (
                        <Clock aria-hidden size={12} />
                      )}
                      {t(`indexing.badge.${indexing.status}`)}
                    </span>
                    <p className={hintClass}>
                      {indexing.status === "not_applicable"
                        ? t("indexing.notApplicable")
                        : indexing.status === "failed"
                          ? t("indexing.failed")
                          : t(`indexing.${indexing.status}`)}
                    </p>
                    {indexing.status === "failed" ? (
                      <>
                        <p className={hintClass}>
                          {t("indexing.failureReason", {
                            reason: indexing.failureReason,
                          })}
                        </p>
                        <Button
                          className="w-fit justify-self-start bg-card text-[13px]! font-semibold!"
                          disabled={retryIndexMutation.isPending}
                          onClick={() =>
                            runKnowledgeWriteAction(
                              user.businessWritesAllowed,
                              () => {
                                setDemoBlockedAction(null);
                                retryIndexMutation.mutate();
                              },
                              () => setDemoBlockedAction("retryIndex"),
                            )
                          }
                          size="sm"
                          type="button"
                          variant="secondary"
                        >
                          <RefreshCw aria-hidden size={14} />
                          {retryIndexMutation.isPending
                            ? t("indexing.retrying")
                            : t("indexing.retry")}
                        </Button>
                        {demoActionFeedback("retryIndex")}
                      </>
                    ) : null}
                  </>
                ) : null}
                <p className={hintClass}>{t("indexHint")}</p>
              </div>
            </section>
          ) : null}

          {effectiveArticleId && isArchived ? (
            <section aria-label={t("panelArchive")} className={panelClass}>
              <div className={panelBodyClass}>
                <Button
                  className="w-fit justify-self-start bg-card text-[13px]! font-semibold!"
                  disabled={restoreMutation.isPending}
                  onClick={() =>
                    runKnowledgeWriteAction(
                      user.businessWritesAllowed,
                      () => {
                        setDemoBlockedAction(null);
                        restoreMutation.mutate();
                      },
                      () => setDemoBlockedAction("restore"),
                    )
                  }
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {restoreMutation.isPending
                    ? t("archived.restoring")
                    : t("archived.restoreAction")}
                </Button>
                {demoActionFeedback("restore")}
                {restoreError ? (
                  <p
                    className="m-0 rounded-[7px] border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-[13.5px] leading-[1.55] text-destructive"
                    role="alert"
                  >
                    {restoreError}
                  </p>
                ) : null}
              </div>
            </section>
          ) : null}

          {effectiveArticleId && !isArchived ? (
            <section aria-label={t("panelArchive")} className={panelClass}>
              <div className={panelBodyClass}>
                <Button
                  className="w-fit justify-self-start border-destructive/30 bg-card text-[13px]! font-semibold! text-destructive hover:bg-destructive/10 hover:text-destructive"
                  disabled={isDirty || archiveMutation.isPending}
                  onClick={() =>
                    runKnowledgeWriteAction(
                      user.businessWritesAllowed,
                      () => {
                        setDemoBlockedAction(null);
                        archiveMutation.mutate();
                      },
                      () => setDemoBlockedAction("archive"),
                    )
                  }
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {archiveMutation.isPending
                    ? t("archived.archiving")
                    : t("archived.archiveAction")}
                </Button>
                {demoActionFeedback("archive")}
                {archiveError ? (
                  <p
                    className="m-0 rounded-[7px] border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-[13.5px] leading-[1.55] text-destructive"
                    role="alert"
                  >
                    {archiveError}
                  </p>
                ) : null}
              </div>
            </section>
          ) : null}
        </aside>
      </div>
    </main>
  );
}
