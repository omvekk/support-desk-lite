"use client";

import type { KnowledgeCategory } from "@repo/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, Lock, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { clientEnv } from "@/config/env.client";
import { currentUserQueryOptions } from "@/features/auth/queries";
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
import "./knowledge-categories.css";

type Feedback =
  | { tone: "success"; message: string }
  | { tone: "error"; message: string }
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
  onError,
  onSuccess,
}: {
  category: KnowledgeCategory;
  canManage: boolean;
  writesAllowed: boolean;
  onRenamed: () => Promise<void>;
  onDeleted: () => Promise<void>;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
}) {
  const t = useTranslations("knowledgeCategories");
  const apiBaseUrl = clientEnv.NEXT_PUBLIC_API_URL;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);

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

  if (editing) {
    return (
      <li className="knowledge-category-row">
        <div className="knowledge-category-edit">
          <Input
            aria-label={t("renameLabel")}
            disabled={pending}
            maxLength={40}
            onChange={(event) => setName(event.target.value)}
            value={name}
          />
          <Button
            disabled={pending}
            onClick={() => {
              const parsed = knowledgeCategoryFormSchema.safeParse({ name });
              if (!parsed.success) {
                onError(t("validation.name"));
                return;
              }
              renameMutation.mutate(parsed.data.name);
            }}
            type="button"
          >
            {renameMutation.isPending ? (
              <LoaderCircle aria-hidden className="request-spinner" size={16} />
            ) : (
              t("saveRename")
            )}
          </Button>
          <Button
            disabled={pending}
            onClick={() => {
              setName(category.name);
              setEditing(false);
            }}
            type="button"
            variant="secondary"
          >
            {t("cancel")}
          </Button>
        </div>
      </li>
    );
  }

  return (
    <li className="knowledge-category-row">
      <div>
        <div className="knowledge-category-row__name">{category.name}</div>
        <div className="knowledge-category-row__count">
          {t("referenceCount", { count: category.referenceCount })}
        </div>
      </div>
      {canManage && writesAllowed ? (
        <div className="knowledge-category-row__actions">
          <Button
            aria-label={t("renameAction", { name: category.name })}
            disabled={pending}
            onClick={() => setEditing(true)}
            type="button"
            variant="secondary"
          >
            <Pencil aria-hidden size={16} />
            {t("rename")}
          </Button>
          <Button
            aria-label={t("deleteAction", { name: category.name })}
            disabled={pending || !canDelete}
            onClick={() => deleteMutation.mutate()}
            type="button"
            variant="secondary"
          >
            <Trash2 aria-hidden size={16} />
            {deleteMutation.isPending ? t("deleting") : t("delete")}
          </Button>
        </div>
      ) : null}
      {canManage && writesAllowed && !canDelete ? (
        <p className="knowledge-category-row__note">{t("deleteBlocked")}</p>
      ) : null}
    </li>
  );
}

export function KnowledgeCategoryManagementWorkspace() {
  const t = useTranslations("knowledgeCategories");
  const queryClient = useQueryClient();
  const apiBaseUrl = clientEnv.NEXT_PUBLIC_API_URL;
  const currentUser = useQuery(currentUserQueryOptions());
  const accountId = currentUser.data?.id ?? "";
  const categories = useQuery({
    ...knowledgeCategoryListQueryOptions(accountId),
    enabled: Boolean(accountId),
  });
  const [newName, setNewName] = useState("");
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
      setNewName("");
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
      <main className="knowledge-categories-loading" role="status">
        <LoaderCircle aria-hidden className="request-spinner" size={20} />
        {t("loading")}
      </main>
    );
  }

  if (currentUser.isError || categories.isError || !currentUser.data) {
    return (
      <main className="knowledge-categories-page">
        <Card className="knowledge-categories-forbidden">
          <p role="alert">{t("loadError")}</p>
          <Button onClick={() => void categories.refetch()} type="button">
            {t("retry")}
          </Button>
        </Card>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="knowledge-categories-page">
        <header className="knowledge-categories-page__head">
          <h1>{t("title")}</h1>
          <p>{t("intro")}</p>
        </header>
        <Card className="knowledge-categories-forbidden">
          <Lock aria-hidden size={24} />
          <h2>{t("forbiddenTitle")}</h2>
          <p>{t("forbiddenBody")}</p>
          <Link className="workspace-primary-link" href="/desk/tickets">
            {t("backToDesk")}
          </Link>
        </Card>
      </main>
    );
  }

  const addDisabled = createMutation.isPending || !writesAllowed;

  return (
    <main className="knowledge-categories-page">
      <header className="knowledge-categories-page__head">
        <h1>{t("title")}</h1>
        <p>{t("intro")}</p>
      </header>

      <Card className="knowledge-categories-panel">
        {feedback ? (
          <div
            className={
              feedback.tone === "success"
                ? "knowledge-categories-alert knowledge-categories-alert--success"
                : "knowledge-categories-alert knowledge-categories-alert--error"
            }
            role="status"
          >
            {feedback.message}
          </div>
        ) : null}

        {!writesAllowed ? (
          <div
            className="knowledge-categories-alert knowledge-categories-alert--error"
            role="status"
          >
            {t("readOnlyNotice")}
          </div>
        ) : null}

        <div className="knowledge-categories-add">
          <Input
            aria-label={t("newCategoryLabel")}
            disabled={addDisabled}
            maxLength={40}
            onChange={(event) => setNewName(event.target.value)}
            placeholder={t("newCategoryPlaceholder")}
            value={newName}
          />
          <Button
            aria-busy={createMutation.isPending}
            disabled={addDisabled}
            onClick={() => {
              const parsed = knowledgeCategoryFormSchema.safeParse({
                name: newName,
              });
              if (!parsed.success) {
                setFeedback({ tone: "error", message: t("validation.name") });
                return;
              }
              createMutation.mutate(parsed.data);
            }}
            type="button"
          >
            {createMutation.isPending ? (
              <LoaderCircle aria-hidden className="request-spinner" size={16} />
            ) : (
              <Plus aria-hidden size={16} />
            )}
            {createMutation.isPending ? t("creating") : t("addCategory")}
          </Button>
        </div>

        <ul className="knowledge-categories-list">
          {sortedItems.length === 0 ? <p>{t("empty")}</p> : null}
          {sortedItems.map((category) => (
            <CategoryRow
              canManage={isAdmin}
              category={category}
              key={category.id}
              onDeleted={refreshCategories}
              onError={(message) => setFeedback({ tone: "error", message })}
              onRenamed={refreshCategories}
              onSuccess={(message) => setFeedback({ tone: "success", message })}
              writesAllowed={writesAllowed}
            />
          ))}
        </ul>

        <p className="knowledge-categories-hint">{t("renameHint")}</p>
      </Card>
    </main>
  );
}
