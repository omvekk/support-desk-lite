"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { KnowledgeCategory } from "@repo/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, Lock, Plus, Tag, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clientEnv } from "@/config/env.client";
import { currentUserQueryOptions } from "@/features/auth/queries";
import {
  knowledgeFieldFocusClass,
  knowledgePageMainClass as pageMainClass,
} from "@/features/knowledge/knowledge-page-classes";
import { knowledgeCategoryListQueryOptions } from "@/features/knowledge/queries";
import { knowledgeCategoryListQueryKey } from "@/features/knowledge/query-keys";
import {
  createKnowledgeCategory,
  deleteKnowledgeCategory,
  updateKnowledgeCategory,
} from "@/features/knowledge/requests";
import {
  type KnowledgeCategoryFormValues,
  knowledgeCategoryFormSchema,
} from "@/features/knowledge/schemas";
import { ApiHttpError } from "@/lib/api/http-client";
import { runBusinessWriteGate } from "@/lib/business-write-gate";

type Feedback =
  | { tone: "success"; message: string }
  | { tone: "error"; message: string }
  | { tone: "error"; messageKey: "demoActionUnavailable" }
  | null;

function resolveMutationError(error: unknown, fallback: string) {
  if (error instanceof ApiHttpError) return error.message;
  return fallback;
}

function CategoryRow({
  category,
  canManage,
  writesAllowed,
  onRenamed,
  onDeleted,
  onActionStart,
  onError,
  onSuccess,
}: {
  category: KnowledgeCategory;
  canManage: boolean;
  writesAllowed: boolean;
  onRenamed: () => Promise<void>;
  onDeleted: () => Promise<void>;
  onActionStart: () => void;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
}) {
  const t = useTranslations("knowledgeCategories");
  const tWorkspace = useTranslations("workspace");
  const apiBaseUrl = clientEnv.NEXT_PUBLIC_API_URL;
  const [editing, setEditing] = useState(false);
  const [demoActionUnavailable, setDemoActionUnavailable] = useState(false);
  const form = useForm<KnowledgeCategoryFormValues>({
    defaultValues: { name: category.name },
    resolver: zodResolver(knowledgeCategoryFormSchema),
    mode: "onSubmit",
  });

  const renameMutation = useMutation({
    mutationFn: (nextName: string) =>
      updateKnowledgeCategory(apiBaseUrl, category.id, { name: nextName }),
    onSuccess: async () => {
      await onRenamed();
      setEditing(false);
      onSuccess(t("renameSuccess"));
    },
    onError: (error) => {
      onError(resolveMutationError(error, t("renameFailed")));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteKnowledgeCategory(apiBaseUrl, category.id),
    onSuccess: async () => {
      await onDeleted();
      onSuccess(t("deleteSuccess"));
    },
    onError: (error) => {
      onError(resolveMutationError(error, t("deleteFailed")));
    },
  });

  const pending = renameMutation.isPending || deleteMutation.isPending;
  const canDelete = category.referenceCount === 0;

  function submitRename() {
    onActionStart();
    setDemoActionUnavailable(false);
    runBusinessWriteGate(
      writesAllowed,
      () =>
        void form.handleSubmit(
          (values) => renameMutation.mutate(values.name),
          () => onError(t("validation.name")),
        )(),
      () => setDemoActionUnavailable(true),
    );
  }

  if (editing) {
    return (
      <li className="grid grid-cols-1 items-center gap-3 rounded-[14px] border border-border bg-card px-4 py-3.5 shadow-1 transition-colors hover:border-input max-[640px]:grid-cols-1">
        <form
          className="col-span-full flex flex-wrap items-center gap-2"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submitRename();
          }}
        >
          <Input
            aria-label={t("renameLabel")}
            className={`h-[34px] max-w-[320px] flex-[1_1_200px] rounded-[7px] border-input text-[15px]! ${knowledgeFieldFocusClass}`}
            disabled={pending}
            maxLength={40}
            {...form.register("name")}
          />
          <Button
            disabled={pending}
            className="text-[13px]! font-semibold!"
            size="sm"
            type="submit"
          >
            {renameMutation.isPending ? (
              <LoaderCircle aria-hidden className="animate-spin" size={16} />
            ) : (
              t("saveRename")
            )}
          </Button>
          <Button
            disabled={pending}
            onClick={() => {
              form.reset({ name: category.name });
              setEditing(false);
            }}
            className="text-[13px]! font-semibold!"
            size="sm"
            type="button"
            variant="secondary"
          >
            {t("cancel")}
          </Button>
        </form>
        {demoActionUnavailable ? (
          <p
            aria-live="polite"
            className="col-span-full m-0 rounded-[7px] border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-[13.5px] leading-[1.55] text-destructive"
            role="status"
          >
            {tWorkspace("demoActionUnavailable")}
          </p>
        ) : null}
      </li>
    );
  }

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[14px] border border-border bg-card px-4 py-3.5 shadow-1 transition-colors hover:border-input max-[640px]:grid-cols-1">
      <div className="grid min-w-0 gap-0.5">
        <div className="font-semibold break-words text-foreground">
          {category.name}
        </div>
        <div className="text-[13px] text-muted-foreground">
          {t("referenceCount", { count: category.referenceCount })}
        </div>
      </div>
      {canManage ? (
        <div className="flex flex-wrap items-center justify-end gap-1 max-[640px]:justify-start">
          <Button
            aria-label={t("renameAction", { name: category.name })}
            className="h-7 rounded-[6px]! px-2 text-[12px]! font-medium! text-secondary-foreground"
            disabled={pending}
            onClick={() => {
              onActionStart();
              setDemoActionUnavailable(false);
              form.reset({ name: category.name });
              setEditing(true);
            }}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Tag aria-hidden size={13} />
            {t("rename")}
          </Button>
          <Button
            aria-label={t("deleteAction", { name: category.name })}
            className="h-7 rounded-[6px]! px-2 text-[12px]! font-medium! text-danger transition-colors duration-[140ms] hover:bg-danger-soft hover:text-danger active:not-aria-[haspopup]:translate-y-0"
            disabled={pending || !canDelete}
            onClick={() => {
              onActionStart();
              setDemoActionUnavailable(false);
              runBusinessWriteGate(
                writesAllowed,
                () => deleteMutation.mutate(),
                () => setDemoActionUnavailable(true),
              );
            }}
            size="sm"
            type="button"
            variant="ghost"
          >
            <X aria-hidden size={13} />
            {deleteMutation.isPending ? t("deleting") : t("delete")}
          </Button>
        </div>
      ) : null}
      {demoActionUnavailable ? (
        <p
          aria-live="polite"
          className="col-span-full m-0 rounded-[7px] border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-[13.5px] leading-[1.55] text-destructive"
          role="status"
        >
          {tWorkspace("demoActionUnavailable")}
        </p>
      ) : null}
      {canManage && !canDelete ? (
        <p className="col-span-full m-0 max-w-[34ch] text-[12.5px] leading-normal text-muted-foreground max-[640px]:max-w-none">
          {t("deleteBlocked")}
        </p>
      ) : null}
    </li>
  );
}

export function KnowledgeCategoryManagementWorkspace() {
  const t = useTranslations("knowledgeCategories");
  const tWorkspace = useTranslations("workspace");
  const queryClient = useQueryClient();
  const apiBaseUrl = clientEnv.NEXT_PUBLIC_API_URL;
  const currentUser = useQuery(currentUserQueryOptions());
  const accountId = currentUser.data?.id ?? "";
  const categories = useQuery({
    ...knowledgeCategoryListQueryOptions(accountId),
    enabled: Boolean(accountId),
  });
  const createForm = useForm<KnowledgeCategoryFormValues>({
    defaultValues: { name: "" },
    resolver: zodResolver(knowledgeCategoryFormSchema),
    mode: "onSubmit",
  });
  const [feedback, setFeedback] = useState<Feedback>(null);

  const isAdmin = currentUser.data?.role === "admin";
  const writesAllowed = currentUser.data?.businessWritesAllowed ?? false;

  const createMutation = useMutation({
    mutationFn: (values: KnowledgeCategoryFormValues) =>
      createKnowledgeCategory(apiBaseUrl, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: knowledgeCategoryListQueryKey,
      });
      createForm.reset({ name: "" });
      setFeedback({ tone: "success", message: t("createSuccess") });
    },
    onError: (error) => {
      setFeedback({
        tone: "error",
        message: resolveMutationError(error, t("createFailed")),
      });
    },
  });

  const refreshCategories = async () => {
    await queryClient.invalidateQueries({
      queryKey: knowledgeCategoryListQueryKey,
    });
  };

  const sortedItems = useMemo(() => {
    const items = categories.data?.items ?? [];
    return [...items].sort((left, right) =>
      left.name.localeCompare(right.name),
    );
  }, [categories.data?.items]);

  if (currentUser.isPending || categories.isPending) {
    return (
      <main
        className={`${pageMainClass} inline-flex min-h-[120px] items-center gap-2 text-muted-foreground`}
        role="status"
      >
        <LoaderCircle aria-hidden className="animate-spin" size={20} />
        {t("loading")}
      </main>
    );
  }

  if (currentUser.isError || categories.isError || !currentUser.data) {
    return (
      <main className={pageMainClass}>
        <div className="grid justify-items-start gap-3 rounded-[14px] border border-border bg-card px-5 py-7">
          <p className="m-0 text-[13.5px] text-muted-foreground" role="alert">
            {t("loadError")}
          </p>
          <Button onClick={() => void categories.refetch()} type="button">
            {t("retry")}
          </Button>
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className={pageMainClass}>
        <header className="mb-[18px]">
          <h1 className="text-[clamp(22px,2.4vw,28px)] font-semibold leading-[1.25] tracking-[-0.018em] text-foreground">
            {t("title")}
          </h1>
          <p className="mt-[5px] text-[13.5px] leading-normal text-muted-foreground">
            {t("intro")}
          </p>
        </header>
        <div className="grid justify-items-start gap-3 rounded-[14px] border border-border bg-card px-5 py-7 text-left">
          <Lock aria-hidden size={24} />
          <h2 className="m-0 text-[15px] font-semibold">
            {t("forbiddenTitle")}
          </h2>
          <p className="m-0 text-[13.5px] text-muted-foreground">
            {t("forbiddenBody")}
          </p>
          <Link
            className="inline-flex min-h-9 items-center justify-center rounded-[7px] bg-foreground px-3 text-[13px] font-semibold text-primary-foreground transition-colors hover:bg-foreground/85"
            href="/desk/knowledge/articles"
          >
            {t("backToKnowledge")}
          </Link>
        </div>
      </main>
    );
  }

  const addDisabled = createMutation.isPending;

  return (
    <main className={pageMainClass}>
      <header className="mb-[18px]">
        <h1 className="text-[clamp(22px,2.4vw,28px)] font-semibold leading-[1.25] tracking-[-0.018em] text-foreground">
          {t("title")}
        </h1>
        <p className="mt-[5px] text-[13.5px] leading-normal text-muted-foreground">
          {t("intro")}
        </p>
      </header>

      <section aria-label={t("panelTitle")} className="grid gap-3.5">
        <div className="grid gap-3.5">
          {feedback ? (
            <div
              className={
                feedback.tone === "success"
                  ? "rounded-[7px] border border-success-line bg-success-soft px-3 py-2.5 text-[13.5px] leading-[1.55] text-success"
                  : "rounded-[7px] border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-[13.5px] leading-[1.55] text-destructive"
              }
              aria-live="polite"
              role="status"
            >
              {"messageKey" in feedback
                ? tWorkspace(feedback.messageKey)
                : feedback.message}
            </div>
          ) : null}

          <form
            className="flex flex-wrap items-start gap-2"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              setFeedback(null);
              runBusinessWriteGate(
                writesAllowed,
                () =>
                  void createForm.handleSubmit(
                    (values) => createMutation.mutate(values),
                    () =>
                      setFeedback({
                        tone: "error",
                        message: t("validation.name"),
                      }),
                  )(),
                () =>
                  setFeedback({
                    tone: "error",
                    messageKey: "demoActionUnavailable",
                  }),
              );
            }}
          >
            <Input
              aria-label={t("newCategoryLabel")}
              className={`h-[38px] max-w-[420px] flex-[1_1_260px] rounded-[7px] border-input text-[15px]! ${knowledgeFieldFocusClass}`}
              disabled={addDisabled}
              maxLength={40}
              placeholder={t("newCategoryPlaceholder")}
              {...createForm.register("name")}
            />
            <Button
              aria-busy={createMutation.isPending}
              className="h-9 bg-foreground px-3 text-[13px]! font-semibold! text-primary-foreground hover:bg-foreground/85"
              disabled={addDisabled}
              type="submit"
            >
              {createMutation.isPending ? (
                <LoaderCircle aria-hidden className="animate-spin" size={16} />
              ) : (
                <Plus aria-hidden size={16} />
              )}
              {createMutation.isPending ? t("creating") : t("addCategory")}
            </Button>
          </form>

          <ul className="grid gap-2.5">
            {sortedItems.length === 0 ? (
              <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                <p className="text-[13px] text-muted-foreground">
                  {t("empty")}
                </p>
              </li>
            ) : null}
            {sortedItems.map((category) => (
              <CategoryRow
                canManage={isAdmin}
                category={category}
                key={category.id}
                onActionStart={() => setFeedback(null)}
                onDeleted={refreshCategories}
                onError={(message) => setFeedback({ tone: "error", message })}
                onRenamed={refreshCategories}
                onSuccess={(message) =>
                  setFeedback({ tone: "success", message })
                }
                writesAllowed={writesAllowed}
              />
            ))}
          </ul>

          <p className="m-0 text-[12.5px] leading-normal text-muted-foreground">
            {t("renameHint")}
          </p>
        </div>
      </section>
    </main>
  );
}
